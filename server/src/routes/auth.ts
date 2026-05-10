import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { db, User } from '../db/schema';
import { signToken, requireAuth, AuthRequest } from '../middleware/auth';
import { computeRunway } from '../services/runway';

const router = Router();

router.post('/register', (req, res) => {
  const { email, password, username } = req.body || {};
  if (!email || !password || !username) {
    return res.status(400).json({ success: false, error: 'Missing fields' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    return res.status(409).json({ success: false, error: 'Email already in use' });
  }
  const hash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare(
      `INSERT INTO users (email, password_hash, username, monthly_burn, bank_balance)
       VALUES (?, ?, ?, 0, 0)`
    )
    .run(email, hash, username);
  const userId = result.lastInsertRowid as number;
  const token = signToken(userId);
  const user = db.prepare('SELECT id, email, username, monthly_burn, bank_balance FROM users WHERE id = ?').get(userId);
  res.json({ success: true, data: { token, user } });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ success: false, error: 'Missing fields' });
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as User | undefined;
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ success: false, error: 'Invalid credentials' });
  }
  const token = signToken(user.id);
  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        monthly_burn: user.monthly_burn,
        bank_balance: user.bank_balance,
      },
    },
  });
});

router.get('/me', requireAuth, (req: AuthRequest, res) => {
  const user = db
    .prepare('SELECT id, email, username, monthly_burn, bank_balance FROM users WHERE id = ?')
    .get(req.userId!) as any;
  if (!user) return res.status(404).json({ success: false, error: 'Not found' });
  const runway = computeRunway(req.userId!);
  res.json({ success: true, data: { user, runway } });
});

export default router;
