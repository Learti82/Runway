import Anthropic from '@anthropic-ai/sdk';
import { db, Client, Invoice, PipelineItem, User } from '../db/schema';
import { computeRunway } from './runway';

const MODEL = 'claude-sonnet-4-20250514';

const SYSTEM_PROMPT = `You are a financial advisor for a freelancer. Analyze their business data and return 2-4 actionable insights as JSON array. Each insight must be specific to their actual numbers — never generic advice.

Return ONLY valid JSON, no markdown:
[
  {
    "message": "string — one specific, actionable sentence",
    "type": "warning" | "opportunity" | "info"
  }
]

Rules:
- warning: something that will hurt their runway if not addressed (overdue invoice, quiet client pattern, empty pipeline)
- opportunity: something they can do to increase runway (propose retainer to long-term client, follow up on old proposal)
- info: neutral observation (runway improved, a client pattern worth knowing)
- Never say "consider" or "you might want to" — be direct
- Reference actual client names, amounts, and days from the data`;

export async function generateInsights(userId: number) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as User;
  const clients = db.prepare('SELECT * FROM clients WHERE user_id = ?').all(userId) as Client[];
  const invoices = db
    .prepare(
      `SELECT invoices.*, clients.name AS client_name FROM invoices
       LEFT JOIN clients ON clients.id = invoices.client_id
       WHERE invoices.user_id = ?`
    )
    .all(userId) as (Invoice & { client_name: string })[];
  const pipeline = db.prepare('SELECT * FROM pipeline WHERE user_id = ?').all(userId) as PipelineItem[];
  const runway = computeRunway(userId);

  const today = new Date();
  const daysSince = (d: string | null) => {
    if (!d) return null;
    return Math.floor((today.getTime() - new Date(d).getTime()) / (1000 * 60 * 60 * 24));
  };

  const payload = {
    runway_months: Number(runway.runway_months.toFixed(2)),
    monthly_burn: user.monthly_burn,
    bank_balance: user.bank_balance,
    confirmed_monthly: runway.confirmed_monthly,
    pipeline_monthly: Number(runway.pipeline_monthly.toFixed(2)),
    overdue_risk: runway.overdue_risk,
    clients: clients.map((c) => ({
      name: c.name,
      status: c.status,
      monthly_value: c.monthly_value,
      days_since_contact: daysSince(c.last_contact_date),
    })),
    invoices: invoices.map((i) => ({
      client: i.client_name,
      amount: i.amount,
      status: i.status,
      due_date: i.due_date,
      days_overdue:
        i.status === 'overdue' ? Math.max(0, daysSince(i.due_date) ?? 0) : 0,
    })),
    pipeline: pipeline.map((p) => ({
      label: p.label,
      value: p.value,
      probability: p.probability,
      expected_close_date: p.expected_close_date,
    })),
  };

  const apiKey = process.env.ANTHROPIC_API_KEY;
  let parsed: { message: string; type: string }[] = [];

  if (apiKey) {
    const client = new Anthropic({ apiKey });
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 1024,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `Here is the freelancer's current data:\n${JSON.stringify(payload, null, 2)}\n\nReturn the JSON array now.`,
        },
      ],
    });
    const textBlock = response.content.find((b) => b.type === 'text');
    const raw = textBlock && textBlock.type === 'text' ? textBlock.text : '[]';
    const cleaned = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '');
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = [];
    }
  }

  if (!parsed.length) {
    parsed = fallbackInsights(payload);
  }

  // Mark previous insights dismissed so latest set is foregrounded? No — keep history. Just insert new ones.
  const insert = db.prepare(
    `INSERT INTO insights (user_id, message, type) VALUES (?, ?, ?)`
  );
  const inserted: any[] = [];
  for (const p of parsed.slice(0, 4)) {
    const type = ['warning', 'opportunity', 'info'].includes(p.type) ? p.type : 'info';
    const result = insert.run(userId, p.message, type);
    inserted.push({ id: result.lastInsertRowid, message: p.message, type, dismissed: 0 });
  }
  return inserted;
}

function fallbackInsights(payload: any): { message: string; type: string }[] {
  const out: { message: string; type: string }[] = [];
  const overdue = payload.invoices.filter((i: any) => i.status === 'overdue');
  if (overdue.length) {
    const i = overdue[0];
    out.push({
      message: `${i.client} invoice of €${i.amount} is ${i.days_overdue} days overdue — send a follow-up today.`,
      type: 'warning',
    });
  }
  const quiet = payload.clients.find(
    (c: any) => c.status === 'quiet' && (c.days_since_contact ?? 0) > 7
  );
  if (quiet) {
    out.push({
      message: `${quiet.name} has been quiet for ${quiet.days_since_contact} days — propose a retainer to lock in €${quiet.monthly_value}/month.`,
      type: 'opportunity',
    });
  }
  if (!payload.pipeline.length) {
    out.push({
      message: 'Pipeline is empty — add at least two prospects this week to protect runway.',
      type: 'warning',
    });
  }
  if (!out.length) {
    out.push({
      message: `Runway sits at ${payload.runway_months.toFixed(1)} months — keep pipeline moving to stay above 6.`,
      type: 'info',
    });
  }
  return out;
}
