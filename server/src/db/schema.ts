import Database from 'better-sqlite3';
import path from 'path';

const dbPath = process.env.DATABASE_PATH || './runway.db';
export const db = new Database(path.resolve(dbPath));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      username TEXT NOT NULL,
      monthly_burn REAL NOT NULL DEFAULT 0,
      bank_balance REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'active',
      last_contact_date TEXT,
      monthly_value REAL NOT NULL DEFAULT 0,
      notes TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
      amount REAL NOT NULL,
      issued_date TEXT NOT NULL DEFAULT (date('now')),
      due_date TEXT NOT NULL,
      paid_date TEXT,
      status TEXT NOT NULL DEFAULT 'sent'
    );

    CREATE TABLE IF NOT EXISTS pipeline (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL,
      value REAL NOT NULL DEFAULT 0,
      probability INTEGER NOT NULL DEFAULT 50,
      expected_close_date TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS insights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      message TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'info',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      dismissed INTEGER NOT NULL DEFAULT 0
    );
  `);
}

export interface User {
  id: number;
  email: string;
  password_hash: string;
  username: string;
  monthly_burn: number;
  bank_balance: number;
  created_at: string;
}

export interface Client {
  id: number;
  user_id: number;
  name: string;
  status: 'active' | 'quiet' | 'lost';
  last_contact_date: string | null;
  monthly_value: number;
  notes: string;
}

export interface Invoice {
  id: number;
  user_id: number;
  client_id: number;
  amount: number;
  issued_date: string;
  due_date: string;
  paid_date: string | null;
  status: 'draft' | 'sent' | 'overdue' | 'paid';
}

export interface PipelineItem {
  id: number;
  user_id: number;
  label: string;
  value: number;
  probability: number;
  expected_close_date: string;
}

export interface Insight {
  id: number;
  user_id: number;
  message: string;
  type: 'warning' | 'opportunity' | 'info';
  created_at: string;
  dismissed: number;
}
