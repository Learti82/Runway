import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiGet, apiPatch, apiPost } from '../lib/api';
import { useEffect, useMemo } from 'react';
import { clientHealthColor, formatEuro, runwayColor } from '../lib/format';

interface Runway {
  runway_months: number;
  display: string;
  confirmed_monthly: number;
  pipeline_monthly: number;
  overdue_risk: number;
}

interface Insight {
  id: number;
  message: string;
  type: 'warning' | 'opportunity' | 'info';
}

interface ClientItem {
  id: number;
  name: string;
  status: string;
  monthly_value: number;
  days_since_contact: number | null;
}

interface DashboardData {
  runway: Runway;
  clients: ClientItem[];
  client_summary: { active: number; quiet: number; lost: number };
  overdue_invoices: any[];
  insights_count: number;
  insights: Insight[];
}

const LS_KEY = 'runway-yesterday';

export default function Home() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => apiGet<DashboardData>('/dashboard'),
  });

  const delta = useMemo(() => {
    if (!data) return null;
    try {
      const stored = localStorage.getItem(LS_KEY);
      const today = new Date().toISOString().slice(0, 10);
      const current = data.runway.runway_months;
      if (stored) {
        const parsed = JSON.parse(stored) as { date: string; value: number };
        if (parsed.date !== today) {
          const d = current - parsed.value;
          return d;
        }
      }
      return null;
    } catch {
      return null;
    }
  }, [data]);

  useEffect(() => {
    if (!data) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      const stored = localStorage.getItem(LS_KEY);
      const parsed = stored ? (JSON.parse(stored) as { date: string; value: number }) : null;
      if (!parsed || parsed.date !== today) {
        localStorage.setItem(
          LS_KEY,
          JSON.stringify({ date: today, value: data.runway.runway_months })
        );
      }
    } catch {}
  }, [data]);

  const generate = useMutation({
    mutationFn: () => apiPost('/insights/generate'),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  });

  const dismiss = useMutation({
    mutationFn: (id: number) => apiPatch(`/insights/${id}/dismiss`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['dashboard'] }),
  });

  if (isLoading || !data) return <p className="pt-8 text-center text-neutral-500">Loading…</p>;

  const r = data.runway;
  const color = runwayColor(r.runway_months);

  let statusLine = '';
  const firstOverdue = data.overdue_invoices[0];
  if (firstOverdue) {
    const daysOverdue = Math.floor(
      (Date.now() - new Date(firstOverdue.due_date).getTime()) / 86400000
    );
    statusLine = `${firstOverdue.client_name} invoice overdue ${daysOverdue} days`;
  } else if (r.runway_months > 12) {
    statusLine = 'Healthy runway — keep pipeline moving';
  } else {
    statusLine = `${formatEuro(r.confirmed_monthly)}/mo confirmed + ${formatEuro(r.pipeline_monthly)}/mo pipeline`;
  }
  if (delta !== null && Math.abs(delta) >= 0.05) {
    const sign = delta > 0 ? 'Up' : 'Down';
    statusLine = `${sign} ${Math.abs(delta).toFixed(1)} since yesterday — ${statusLine}`;
  }

  return (
    <div className="space-y-6">
      <section className="text-center pt-6">
        <div style={{ fontSize: 64, fontWeight: 600, color, lineHeight: 1 }}>
          {r.display}
        </div>
        <div className="text-sm text-neutral-500 mt-1">months of runway</div>
        <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-3">{statusLine}</p>
      </section>

      <section>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500">
            Insights
          </h2>
          <button
            onClick={() => generate.mutate()}
            disabled={generate.isPending}
            className="text-xs px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700 disabled:opacity-50"
          >
            {generate.isPending ? 'Refreshing…' : 'Refresh insights'}
          </button>
        </div>
        {data.insights.length === 0 ? (
          <p className="text-sm text-neutral-500">No active insights.</p>
        ) : (
          <div className="space-y-2">
            {data.insights.slice(0, 2).map((ins) => (
              <div
                key={ins.id}
                className="p-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex justify-between items-start gap-3"
              >
                <div className="flex gap-2">
                  <span
                    className="inline-block w-2 h-2 rounded-full mt-1.5"
                    style={{
                      backgroundColor:
                        ins.type === 'warning'
                          ? '#E24B4A'
                          : ins.type === 'opportunity'
                          ? '#1D9E75'
                          : '#EF9F27',
                    }}
                  />
                  <p className="text-sm">{ins.message}</p>
                </div>
                <button
                  onClick={() => dismiss.mutate(ins.id)}
                  className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                >
                  Dismiss
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-500 mb-2">
          Client health
        </h2>
        {data.clients.length === 0 ? (
          <p className="text-sm text-neutral-500">No clients yet.</p>
        ) : (
          <ul className="space-y-1">
            {data.clients.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between p-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: clientHealthColor(c.status, c.days_since_contact) }}
                  />
                  <span className="font-medium">{c.name}</span>
                  <span className="text-xs text-neutral-500 capitalize">{c.status}</span>
                </div>
                <span className="text-sm">{formatEuro(c.monthly_value)}/mo</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
