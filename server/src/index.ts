import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { initSchema } from './db/schema';
import { seedIfEmpty } from './db/seed';
import authRouter from './routes/auth';
import clientsRouter from './routes/clients';
import invoicesRouter from './routes/invoices';
import pipelineRouter from './routes/pipeline';
import profileRouter from './routes/profile';
import insightsRouter from './routes/insights';
import dashboardRouter from './routes/dashboard';

initSchema();
seedIfEmpty();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => res.json({ success: true, data: { ok: true } }));

app.use('/api/auth', authRouter);
app.use('/api/clients', clientsRouter);
app.use('/api/invoices', invoicesRouter);
app.use('/api/pipeline', pipelineRouter);
app.use('/api/profile', profileRouter);
app.use('/api/insights', insightsRouter);
app.use('/api/dashboard', dashboardRouter);

app.use((err: any, _req: any, res: any, _next: any) => {
  console.error(err);
  res.status(500).json({ success: false, error: err?.message || 'Server error' });
});

const port = Number(process.env.PORT) || 3001;
app.listen(port, () => {
  console.log(`Runway server on http://localhost:${port}`);
});
