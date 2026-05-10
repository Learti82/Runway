import { Router } from 'express';
import { db } from '../db/schema';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { computeRunway } from '../services/runway';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthRequest, res) => {
  const rows = db.prepare('SELECT * FROM clients WHERE user_id = ? ORDER BY id DESC').all(req.userId!);
  res.json({ success: true, data: { clients: rows, runway: computeRunway(req.userId!) } });
});

router.post('/', (req: AuthRequest, res) => {
  const { name, monthly_value = 0, notes = '', status = 'active', last_contact_date = null } = req.body || {};
  if (!name) return res.status(400).json({ success: false, error: 'Name required' });
  const result = db
    .prepare(
      `INSERT INTO clients (user_id, name, status, last_contact_date, monthly_value, notes)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(req.userId!, name, status, last_contact_date, monthly_value, notes);
  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(result.lastInsertRowid);
  res.json({ success: true, data: { client, runway: computeRunway(req.userId!) } });
});

router.patch('/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM clients WHERE id = ? AND user_id = ?').get(id, req.userId!);
  if (!existing) return res.status(404).json({ success: false, error: 'Not found' });
  const fields = ['name', 'status', 'last_contact_date', 'monthly_value', 'notes'];
  const updates: string[] = [];
  const values: any[] = [];
  for (const f of fields) {
    if (f in (req.body || {})) {
      updates.push(`${f} = ?`);
      values.push(req.body[f]);
    }
  }
  if (updates.length) {
    values.push(id, req.userId!);
    db.prepare(`UPDATE clients SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`).run(...values);
  }
  const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(id);
  res.json({ success: true, data: { client, runway: computeRunway(req.userId!) } });
});

router.delete('/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM clients WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.userId!);
  res.json({ success: true, data: { runway: computeRunway(req.userId!) } });
});

export default router;
