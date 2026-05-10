import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api';
import EmptyState from '../components/EmptyState';
import { formatEuro } from '../lib/format';

interface Invoice {
  id: number;
  client_id: number;
  client_name: string;
  amount: number;
  due_date: string;
  paid_date: string | null;
  status: 'draft' | 'sent' | 'overdue' | 'paid';
}

interface Client {
  id: number;
  name: string;
}

const STATUS_COLORS: Record<string, string> = {
  overdue: '#E24B4A',
  sent: '#EF9F27',
  draft: '#9CA3AF',
  paid: '#1D9E75',
};

export default function Invoices() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['invoices'],
    queryFn: () => apiGet<{ invoices: Invoice[] }>('/invoices'),
  });
  const { data: clientsData } = useQuery({
    queryKey: ['clients'],
    queryFn: () => apiGet<{ clients: Client[] }>('/clients'),
  });

  const [showAdd, setShowAdd] = useState(false);

  const create = useMutation({
    mutationFn: (body: any) => apiPost('/invoices', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['dashboard-nav'] });
      setShowAdd(false);
    },
  });
  const markPaid = useMutation({
    mutationFn: (id: number) => apiPatch(`/invoices/${id}`, { mark_paid: true }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['dashboard-nav'] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => apiDelete(`/invoices/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoices'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['dashboard-nav'] });
    },
  });

  if (isLoading || !data) return <p className="text-center text-neutral-500 pt-8">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Invoices</h1>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="px-3 py-1.5 rounded bg-runway-green text-white text-sm"
        >
          {showAdd ? 'Cancel' : '+ Add invoice'}
        </button>
      </div>

      {showAdd && (
        <AddForm
          clients={clientsData?.clients || []}
          pending={create.isPending}
          onSubmit={(body) => create.mutate(body)}
        />
      )}

      {data.invoices.length === 0 && !showAdd ? (
        <EmptyState
          message="No invoices yet. Send your first invoice to get paid."
          actionLabel="+ Add invoice"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <ul className="space-y-2">
          {data.invoices.map((inv) => {
            const daysOverdue =
              inv.status === 'overdue'
                ? Math.floor((Date.now() - new Date(inv.due_date).getTime()) / 86400000)
                : null;
            return (
              <li
                key={inv.id}
                className="p-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 flex flex-wrap items-center justify-between gap-2"
              >
                <div>
                  <div className="font-medium">{inv.client_name || 'Unknown'}</div>
                  <div className="text-xs text-neutral-500">
                    Due {inv.due_date}
                    {daysOverdue !== null && (
                      <span className="text-runway-red"> · {daysOverdue}d overdue</span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="text-xs px-2 py-0.5 rounded text-white capitalize"
                    style={{ backgroundColor: STATUS_COLORS[inv.status] || '#888' }}
                  >
                    {inv.status}
                  </span>
                  <span className="text-sm font-medium">{formatEuro(inv.amount)}</span>
                  {inv.status !== 'paid' && (
                    <button
                      onClick={() => markPaid.mutate(inv.id)}
                      className="text-xs px-2 py-1 rounded border border-runway-green text-runway-green"
                    >
                      Mark paid
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (confirm('Delete invoice?')) remove.mutate(inv.id);
                    }}
                    className="text-xs px-2 py-1 rounded border border-neutral-300 dark:border-neutral-700"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AddForm({
  clients,
  onSubmit,
  pending,
}: {
  clients: Client[];
  onSubmit: (body: any) => void;
  pending: boolean;
}) {
  const [client_id, setClient] = useState('');
  const [amount, setAmount] = useState('');
  const [due_date, setDue] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({ client_id: Number(client_id), amount: Number(amount), due_date });
  }

  return (
    <form
      onSubmit={submit}
      className="p-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2"
    >
      <select value={client_id} onChange={(e) => setClient(e.target.value)} required>
        <option value="">Select client…</option>
        {clients.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <input
        type="number"
        placeholder="Amount (€)"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        required
      />
      <input type="date" value={due_date} onChange={(e) => setDue(e.target.value)} required />
      <button disabled={pending} className="px-3 py-1.5 rounded bg-runway-green text-white text-sm disabled:opacity-50">
        {pending ? 'Adding…' : 'Add invoice'}
      </button>
    </form>
  );
}
