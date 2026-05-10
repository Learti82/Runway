import { Router } from 'express';
import { db } from '../db/schema';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { generateInsights } from '../services/ai';
import { computeRunway } from '../services/runway';

const router = Router();
router.use(requireAuth);

router.get('/', (req: AuthRequest, res) => {
  const rows = db
    .prepare(
      `SELECT * FROM insights WHERE user_id = ? AND dismissed = 0 ORDER BY created_at DESC, id DESC`
    )
    .all(req.userId!);
  res.json({ success: true, data: { insights: rows, runway: computeRunway(req.userId!) } });
});

router.post('/generate', async (req: AuthRequest, res) => {
  try {
    const inserted = await generateInsights(req.userId!);
    const rows = db
      .prepare(
        `SELECT * FROM insights WHERE user_id = ? AND dismissed = 0 ORDER BY created_at DESC, id DESC`
      )
      .all(req.userId!);
    res.json({ success: true, data: { insights: rows, new: inserted, runway: computeRunway(req.userId!) } });
  } catch (e: any) {
    console.error('generate insights failed', e);
    res.status(500).json({ success: false, error: e?.message || 'AI failure' });
  }
});

router.patch('/:id/dismiss', (req: AuthRequest, res) => {
  db.prepare('UPDATE insights SET dismissed = 1 WHERE id = ? AND user_id = ?').run(
    Number(req.params.id),
    req.userId!
  );
  res.json({ success: true });
});

// auto-generate on first request of the day if no insights for today
export async function ensureDailyInsights(userId: number) {
  const today = new Date().toISOString().slice(0, 10);
  const row = db
    .prepare(
      `SELECT COUNT(*) AS c FROM insights WHERE user_id = ? AND date(created_at) = ?`
    )
    .get(userId, today) as { c: number };
  if (row.c === 0) {
    try {
      await generateInsights(userId);
    } catch (e) {
      console.error('daily insight generation failed', e);
    }
  }
}

export default router;
