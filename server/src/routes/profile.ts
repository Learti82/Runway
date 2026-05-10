import { Router } from 'express';
import { db } from '../db/schema';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { computeRunway } from '../services/runway';

const router = Router();
router.use(requireAuth);

router.patch('/', (req: AuthRequest, res) => {
  const fields = ['monthly_burn', 'bank_balance', 'username'];
  const updates: string[] = [];
  const values: any[] = [];
  for (const f of fields) {
    if (f in (req.body || {})) {
      updates.push(`${f} = ?`);
      values.push(req.body[f]);
    }
  }
  if (updates.length) {
    values.push(req.userId!);
    db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  }
  const user = db
    .prepare('SELECT id, email, username, monthly_burn, bank_balance FROM users WHERE id = ?')
    .get(req.userId!);
  res.json({ success: true, data: { user, runway: computeRunway(req.userId!) } });
});

router.delete('/', (req: AuthRequest, res) => {
  db.prepare('DELETE FROM users WHERE id = ?').run(req.userId!);
  res.json({ success: true });
});

export default router;
