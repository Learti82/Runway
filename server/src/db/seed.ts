import bcrypt from 'bcryptjs';
import { db } from './schema';

export function seedIfEmpty() {
  const count = (db.prepare('SELECT COUNT(*) AS c FROM users').get() as { c: number }).c;
  if (count > 0) return;

  const hash = bcrypt.hashSync('demo1234', 10);
  const insertUser = db.prepare(
    `INSERT INTO users (email, password_hash, username, monthly_burn, bank_balance)
     VALUES (?, ?, ?, ?, ?)`
  );
  const userResult = insertUser.run('demo@runway.app', hash, 'Demo', 3000, 9000);
  const userId = userResult.lastInsertRowid as number;

  const today = new Date();
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const daysAgo = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return iso(d);
  };
  const daysAhead = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return iso(d);
  };

  const insertClient = db.prepare(
    `INSERT INTO clients (user_id, name, status, last_contact_date, monthly_value, notes)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const acmeId = insertClient.run(userId, 'Acme Co', 'active', daysAgo(2), 2000, 'Long-term client').lastInsertRowid as number;
  const quietId = insertClient.run(userId, 'Beta LLC', 'quiet', daysAgo(12), 1500, 'Went quiet recently').lastInsertRowid as number;
  insertClient.run(userId, 'Gamma Inc', 'lost', daysAgo(60), 0, 'Lost to competitor');

  const insertInvoice = db.prepare(
    `INSERT INTO invoices (user_id, client_id, amount, issued_date, due_date, paid_date, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  insertInvoice.run(userId, acmeId, 2000, daysAgo(40), daysAgo(10), daysAgo(8), 'paid');
  insertInvoice.run(userId, acmeId, 2000, daysAgo(5), daysAhead(5), null, 'sent');
  insertInvoice.run(userId, quietId, 1500, daysAgo(25), daysAgo(8), null, 'overdue');
  insertInvoice.run(userId, acmeId, 500, iso(today), daysAhead(30), null, 'draft');

  const insertPipe = db.prepare(
    `INSERT INTO pipeline (user_id, label, value, probability, expected_close_date)
     VALUES (?, ?, ?, ?, ?)`
  );
  insertPipe.run(userId, 'Delta Project', 3000, 70, daysAhead(30));
  insertPipe.run(userId, 'Epsilon Retainer', 5000, 30, daysAhead(60));

  const insertInsight = db.prepare(
    `INSERT INTO insights (user_id, message, type) VALUES (?, ?, ?)`
  );
  insertInsight.run(userId, 'Beta LLC invoice is 8 days overdue (€1,500) — send a follow-up today.', 'warning');
  insertInsight.run(userId, 'Beta LLC has been quiet for 12 days — propose a retainer to lock in €1,500/month.', 'opportunity');

  console.log('Seeded demo data (demo@runway.app / demo1234)');
}
