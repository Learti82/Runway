import { db, User, Client, Invoice, PipelineItem } from '../db/schema';

export interface RunwayBreakdown {
  runway_months: number;
  display: string;
  confirmed_monthly: number;
  pipeline_monthly: number;
  total_monthly_income: number;
  overdue_risk: number;
  bank_balance: number;
  monthly_burn: number;
}

function monthsUntil(dateStr: string): number {
  const target = new Date(dateStr).getTime();
  const now = Date.now();
  const ms = target - now;
  const months = ms / (1000 * 60 * 60 * 24 * 30);
  return Math.max(0.5, months); // min half a month so probability still counts
}

export function updateOverdueStatus(userId: number) {
  const today = new Date().toISOString().slice(0, 10);
  db.prepare(
    `UPDATE invoices SET status = 'overdue'
     WHERE user_id = ? AND status = 'sent' AND paid_date IS NULL AND due_date < ?`
  ).run(userId, today);
}

export function computeRunway(userId: number): RunwayBreakdown {
  updateOverdueStatus(userId);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as User;
  const clients = db.prepare('SELECT * FROM clients WHERE user_id = ?').all(userId) as Client[];
  const pipeline = db.prepare('SELECT * FROM pipeline WHERE user_id = ?').all(userId) as PipelineItem[];
  const invoices = db.prepare('SELECT * FROM invoices WHERE user_id = ?').all(userId) as Invoice[];

  const confirmed_monthly = clients
    .filter((c) => c.status === 'active')
    .reduce((s, c) => s + (c.monthly_value || 0), 0);

  const pipeline_monthly = pipeline.reduce((s, p) => {
    const months = monthsUntil(p.expected_close_date);
    return s + (p.value / months) * (p.probability / 100);
  }, 0);

  const total_monthly_income = confirmed_monthly + pipeline_monthly;

  const overdue_risk = invoices
    .filter((i) => i.status === 'overdue')
    .reduce((s, i) => s + i.amount, 0);

  const burn = user.monthly_burn || 1;
  const raw =
    (user.bank_balance - overdue_risk + total_monthly_income * 3) / burn;
  const runway_months = Math.max(0, raw);
  const display = runway_months > 12 ? '12+' : runway_months.toFixed(1);

  return {
    runway_months,
    display,
    confirmed_monthly,
    pipeline_monthly,
    total_monthly_income,
    overdue_risk,
    bank_balance: user.bank_balance,
    monthly_burn: user.monthly_burn,
  };
}
