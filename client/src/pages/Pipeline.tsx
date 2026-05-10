import { FormEvent, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiDelete, apiGet, apiPatch, apiPost } from '../lib/api';
import EmptyState from '../components/EmptyState';
import { formatEuro } from '../lib/format';

interface PipelineItem {
  id: number;
  label: string;
  value: number;
  probability: number;
  expected_close_date: string;
}

function monthsUntil(dateStr: string): number {
  const months = (new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24 * 30);
  return Math.max(0.5, months);
}

export default function Pipeline() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ['pipeline'],
    queryFn: () => apiGet<{ pipeline: PipelineItem[] }>('/pipeline'),
  });
  const [showAdd, setShowAdd] = useState(false);

  const create = useMutation({
    mutationFn: (body: any) => apiPost('/pipeline', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pipeline'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setShowAdd(false);
    },
  });
  const update = useMutation({
    mutationFn: ({ id, body }: { id: number; body: any }) => apiPatch(`/pipeline/${id}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pipeline'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => apiDelete(`/pipeline/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pipeline'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (isLoading || !data) return <p className="text-center text-neutral-500 pt-8">Loading…</p>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Pipeline</h1>
        <button
          onClick={() => setShowAdd((v) => !v)}
          className="px-3 py-1.5 rounded bg-runway-green text-white text-sm"
        >
          {showAdd ? 'Cancel' : '+ Add item'}
        </button>
      </div>

      {showAdd && <AddForm onSubmit={(b) => create.mutate(b)} pending={create.isPending} />}

      {data.pipeline.length === 0 && !showAdd ? (
        <EmptyState
          message="No pipeline items yet. Add prospects to project future runway."
          actionLabel="+ Add prospect"
          onAction={() => setShowAdd(true)}
        />
      ) : (
        <ul className="space-y-2">
          {data.pipeline.map((p) => {
            const projected = (p.value / monthsUntil(p.expected_close_date)) * (p.probability / 100);
            return (
              <li
                key={p.id}
                className="p-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2"
              >
                <div className="flex justify-between items-center">
                  <input
                    defaultValue={p.label}
                    onBlur={(e) => {
                      if (e.target.value !== p.label) update.mutate({ id: p.id, body: { label: e.target.value } });
                    }}
                    className="font-medium"
                  />
                  <button
                    onClick={() => {
                      if (confirm('Delete pipeline item?')) remove.mutate(p.id);
                    }}
                    className="text-xs px-2 py-1 rounded border border-runway-red text-runway-red"
                  >
                    Delete
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <label className="block text-xs text-neutral-500">Value (€)
                    <input
                      type="number"
                      defaultValue={p.value}
                      onBlur={(e) =>
                        update.mutate({ id: p.id, body: { value: Number(e.target.value) || 0 } })
                      }
                    />
                  </label>
                  <label className="block text-xs text-neutral-500">Expected close
                    <input
                      type="date"
                      defaultValue={p.expected_close_date}
                      onChange={(e) =>
                        update.mutate({ id: p.id, body: { expected_close_date: e.target.value } })
                      }
                    />
                  </label>
                </div>
                <label className="block text-xs text-neutral-500">
                  Probability: {p.probability}%
                  <input
                    type="range"
                    min={0}
                    max={100}
                    defaultValue={p.probability}
                    onChange={(e) =>
                      update.mutate({ id: p.id, body: { probability: Number(e.target.value) } })
                    }
                  />
                </label>
                <div className="text-xs text-neutral-500">
                  Projected: <span className="text-runway-green font-medium">{formatEuro(projected)}/mo</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function AddForm({ onSubmit, pending }: { onSubmit: (body: any) => void; pending: boolean }) {
  const [label, setLabel] = useState('');
  const [value, setValue] = useState('');
  const [probability, setProb] = useState('50');
  const [date, setDate] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    onSubmit({
      label,
      value: Number(value) || 0,
      probability: Number(probability) || 50,
      expected_close_date: date,
    });
  }
  return (
    <form onSubmit={submit} className="p-3 rounded border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 space-y-2">
      <input placeholder="Label" value={label} onChange={(e) => setLabel(e.target.value)} required />
      <input type="number" placeholder="Value (€)" value={value} onChange={(e) => setValue(e.target.value)} required />
      <label className="block text-xs text-neutral-500">Probability: {probability}%
        <input type="range" min={0} max={100} value={probability} onChange={(e) => setProb(e.target.value)} />
      </label>
      <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
      <button disabled={pending} className="px-3 py-1.5 rounded bg-runway-green text-white text-sm disabled:opacity-50">
        {pending ? 'Adding…' : 'Add item'}
      </button>
    </form>
  );
}
