import { Router } from 'express';
import { db } from '../db/schema';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { computeRunway } from '../services/runway';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthRequest, res) => {
  const rows = db
    .prepare('SELECT * FROM pipeline WHERE user_id = ? ORDER BY expected_close_date ASC')
    .all(req.userId!);
  res.json({ success: true, data: { pipeline: rows, runway: computeRunway(req.userId!) } });
});

router.post('/', (req: AuthRequest, res) => {
  const { label, value = 0, probability = 50, expected_close_date } = req.body || {};
  if (!label || !expected_close_date) {
    return res.status(400).json({ success: false, error: 'Missing fields' });
  }
  const result = db
    .prepare(
      `INSERT INTO pipeline (user_id, label, value, probability, expected_close_date)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(req.userId!, label, value, probability, expected_close_date);
  const item = db.prepare('SELECT * FROM pipeline WHERE id = ?').get(result.lastInsertRowid);
  res.json({ success: true, data: { item, runway: computeRunway(req.userId!) } });
});

router.patch('/:id', (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM pipeline WHERE id = ? AND user_id = ?').get(id, req.userId!);
  if (!existing) return res.status(404).json({ success: false, error: 'Not found' });
  const fields = ['label', 'value', 'probability', 'expected_close_date'];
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
    db.prepare(`UPDATE pipeline SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`).run(...values);
  }
  const item = db.prepare('SELECT * FROM pipeline WHERE id = ?').get(id);
  res.json({ success: true, data: { item, runway: computeRunway(req.userId!) } });
});

router.delete('/:id', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM pipeline WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.userId!);
  res.json({ success: true, data: { runway: computeRunway(req.userId!) } });
});

export default router;
