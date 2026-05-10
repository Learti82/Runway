import { Router } from 'express';
import { db } from '../db/schema';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { computeRunway, updateOverdueStatus } from '../services/runway';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthRequest, res) => {
  updateOverdueStatus(req.userId!);
  const rows = db
    .prepare(
      `SELECT invoices.*, clients.name AS client_name FROM invoices
       LEFT JOIN clients ON clients.id = invoices.client_id
       WHERE invoices.user_id = ?
       ORDER BY
         CASE invoices.status
           WHEN 'overdue' THEN 0
           WHEN 'sent' THEN 1
           WHEN 'draft' THEN 2
           WHEN 'paid' THEN 3
         END, invoices.due_date ASC`
    )
    .all(req.userId!);
  res.json({ success: true, data: { invoices: rows, runway: computeRunway(req.userId!) } });
});

router.post('/', (req: AuthRequest, res) => {
  const { client_id, amount, due_date, status = 'sent' } = req.body || {};
  if (!client_id || !amount || !due_date) {
    return res.status(400).json({ success: false, error: 'Missing fields' });
  }
  const owns = db.prepare('SELECT id FROM clients WHERE id = ? AND user_id = ?').get(client_id, req.userId!);
  if (!owns) return res.status(400).json({ success: false, error: 'Invalid client' });
  const result = db
    .prepare(
      `INSERT INTO invoices (user_id, client_id, amount, due_date, status)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(req.userId!, client_id, amount, due_date, status);
  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(result.lastInsertRowid);
  res.json({ success: true, data: { invoice, runway: computeRunway(req.userId!) } });
});

router.patch('/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM invoices WHERE id = ? AND user_id = ?').get(id, req.userId!);
  if (!existing) return res.status(404).json({ success: false, error: 'Not found' });
  const fields = ['amount', 'due_date', 'paid_date', 'status', 'client_id'];
  const updates: string[] = [];
  const values: any[] = [];
  const body = req.body || {};
  if (body.mark_paid) {
    updates.push('status = ?', 'paid_date = ?');
    values.push('paid', new Date().toISOString().slice(0, 10));
  }
  for (const f of fields) {
    if (f in body) {
      updates.push(`${f} = ?`);
      values.push(body[f]);
    }
  }
  if (updates.length) {
    values.push(id, req.userId!);
    db.prepare(`UPDATE invoices SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`).run(...values);
  }
  const invoice = db.prepare('SELECT * FROM invoices WHERE id = ?').get(id);
  res.json({ success: true, data: { invoice, runway: computeRunway(req.userId!) } });
});

router.delete('/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM invoices WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.userId!);
  res.json({ success: true, data: { runway: computeRunway(req.userId!) } });
});

export default router;
