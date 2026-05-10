# Runway — Freelance Business Survival Tracker

One number that matters: how many months of financial runway you have left.

## Stack
- Frontend: React + Vite + TypeScript, Tailwind, React Router, React Query
- Backend: Node.js + Express + TypeScript, JWT auth, SQLite (better-sqlite3)
- AI: Anthropic Claude (`claude-sonnet-4-20250514`)

## Setup
```bash
cp .env.example .env  # fill in ANTHROPIC_API_KEY, change JWT_SECRET
npm run install:all
npm run dev
```

Server: http://localhost:3001 — Client: http://localhost:5173

Demo account is seeded: `demo@runway.app` / `demo1234`.

## Layout
```
runway/
├── client/  # React + Vite
└── server/  # Express + SQLite
```
