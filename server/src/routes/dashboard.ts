import { Router } from 'express';
import { db, Client } from '../db/schema';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { computeRunway, updateOverdueStatus } from '../services/runway';
import { ensureDailyInsights } from './insights';

const router = Router();
router.use(requireAuth);

router.get('/', async (req: AuthRequest, res) => {
  updateOverdueStatus(req.userId!);
  await ensureDailyInsights(req.userId!);

  const runway = computeRunway(req.userId!);
  const clients = db.prepare('SELECT * FROM clients WHERE user_id = ?').all(req.userId!) as Client[];

  const today = new Date();
  const enrichedClients = clients.map((c) => ({
    ...c,
    days_since_contact: c.last_contact_date
      ? Math.floor((today.getTime() - new Date(c.last_contact_date).getTime()) / 86400000)
      : null,
  }));

  const summary = {
    active: clients.filter((c) => c.status === 'active').length,
    quiet: clients.filter((c) => c.status === 'quiet').length,
    lost: clients.filter((c) => c.status === 'lost').length,
  };

  const overdueInvoices = db
    .prepare(
      `SELECT invoices.*, clients.name AS client_name FROM invoices
       LEFT JOIN clients ON clients.id = invoices.client_id
       WHERE invoices.user_id = ? AND invoices.status = 'overdue'
       ORDER BY invoices.due_date ASC`
    )
    .all(req.userId!);

  const insightsCount = (db
    .prepare('SELECT COUNT(*) AS c FROM insights WHERE user_id = ? AND dismissed = 0')
    .get(req.userId!) as { c: number }).c;

  const insights = db
    .prepare(
      `SELECT * FROM insights WHERE user_id = ? AND dismissed = 0 ORDER BY created_at DESC, id DESC LIMIT 2`
    )
    .all(req.userId!);

  res.json({
    success: true,
    data: {
      runway,
      clients: enrichedClients,
      client_summary: summary,
      overdue_invoices: overdueInvoices,
      insights_count: insightsCount,
      insights,
    },
  });
});

export default router;
