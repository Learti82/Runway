import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api';
import EmptyState from '../components/EmptyState';
import { clientHealthColor, daysBetween, formatEuro } from '../lib/format';

interface Client {
  id: number;
  name: string;
  status: 'active' | 'quiet' | 'lost';
  monthly_value: number;
  notes: string;
  last_contact_date: string | null;
}

export default function Clients() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['clients'],
    queryFn: () => apiGet<{ clients: Client[] }>('/clients'),
  });

  const [showAdd, setShowAdd] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);

  const create = useMutation({
    mutationFn: (body: any) => apiPost('/clients', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setShowAdd(false);
    },
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: number; body: any }) => apiPatch(`/clients/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setEditId(null);
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => apiDelete(`/clients/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (isLoading || !data) return <p className="text-center text-neutral-500 pt-8">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Clients</h1>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="px-3 py-1.5 rounded bg-runway-green text-white text-sm"
        >
          {showAdd ? 'Cancel' : '+ Add client'}
        </button>
      </div>

      {showAdd && <AddForm onSubmit={(body) => create.mutate(body)} pending={create.isPending} />}

      {data.clients.length === 0 && !showAdd ? (
        <EmptyState
          message="No clients yet. Add your first client to start tracking income."
          actionLabel="+ Add client"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <ul className="space-y-2">
          {data.clients.map((c) => (
            <li
              key={c.id}
              className="rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900"
            >
              <button
                className="w-full p-3 flex items-center justify-between"
                onClick={() => setEditId(editId === c.id ? null : c.id)}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: clientHealthColor(c.status, daysBetween(c.last_contact_date)) }}
                  />
                  <span className="font-medium">{c.name}</span>
                  <span className="text-xs px-1.5 py-0.5 rounded bg-neutral-100 dark:bg-neutral-800 capitalize">
                    {c.status}
                  </span>
                </div>
                <div className="text-right">
                  <div className="text-sm">{formatEuro(c.monthly_value)}/mo</div>
                  <div className="text-xs text-neutral-500">
                    {daysBetween(c.last_contact_date) !== null
                      ? `${daysBetween(c.last_contact_date)}d since contact`
                      : 'never contacted'}
                  </div>
                </div>
              </button>
              {editId === c.id && (
                <EditForm
                  client={c}
                  onSave={(body) => update.mutate({ id: c.id, body })}
                  onDelete={() => {
                    if (confirm(`Delete ${c.name}?`)) remove.mutate(c.id);
                  }}
                  pending={update.isPending}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AddForm({ onSubmit, pending }: { onSubmit: (body: any) => void; pending: boolean }) {
  const [name, setName] = useState('');
  const [monthly_value, setMV] = useState('');
  const [notes, setNotes] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({ name, monthly_value: Number(monthly_value) || 0, notes });
  }
  return (
    <form onSubmit={submit} className="p-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2">
      <input placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} required />
      <input placeholder="Monthly value (€)" type="number" value={monthly_value} onChange={(e) => setMV(e.target.value)} />
      <input placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <button disabled={pending} className="px-3 py-1.5 rounded bg-runway-green text-white text-sm disabled:opacity-50">
        {pending ? 'Adding…' : 'Add client'}
      </button>
    </form>
  );
}

function EditForm({
  client,
  onSave,
  onDelete,
  pending,
}: {
  client: Client;
  onSave: (body: any) => void;
  onDelete: () => void;
  pending: boolean;
}) {
  const [name, setName] = useState(client.name);
  const [status, setStatus] = useState(client.status);
  const [monthly_value, setMV] = useState(String(client.monthly_value));
  const [notes, setNotes] = useState(client.notes || '');
  const [lastContact, setLastContact] = useState(client.last_contact_date || '');

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave({
      name,
      status,
      monthly_value: Number(monthly_value) || 0,
      notes,
      last_contact_date: lastContact || null,
    });
  }
  return (
    <form onSubmit={submit} className="p-3 border-t border-neutral-200 dark:border-neutral-800 space-y-2">
      <input value={name} onChange={(e) => setName(e.target.value)} />
      <select value={status} onChange={(e) => setStatus(e.target.value as any)}>
        <option value="active">Active</option>
        <option value="quiet">Quiet</option>
        <option value="lost">Lost</option>
      </select>
      <input type="number" value={monthly_value} onChange={(e) => setMV(e.target.value)} />
      <input placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <label className="block text-xs text-neutral-500">Last contact date
        <input type="date" value={lastContact} onChange={(e) => setLastContact(e.target.value)} />
      </label>
      <div className="flex gap-2">
        <button disabled={pending} className="px-3 py-1.5 rounded bg-runway-green text-white text-sm disabled:opacity-50">
          {pending ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onDelete} className="px-3 py-1.5 rounded border border-runway-red text-runway-red text-sm">
          Delete
        </button>
      </div>
    </form>
  );
}
