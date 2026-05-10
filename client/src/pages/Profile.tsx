import { FormEvent, useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiDelete, apiGet, apiPatch } from '../lib/api';
import { clearToken } from '../lib/auth';

interface Me {
  user: { id: number; email: string; username: string; monthly_burn: number; bank_balance: number };
}

export default function Profile({ onLogout }: { onLogout: () => void }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['me'],
    queryFn: () => apiGet<Me>('/auth/me'),
  });

  const [username, setUsername] = useState('');
  const [burn, setBurn] = useState('');
  const [bank, setBank] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (data) {
      setUsername(data.user.username);
      setBurn(String(data.user.monthly_burn));
      setBank(String(data.user.bank_balance));
    }
  }, [data]);

  const save = useMutation({
    mutationFn: (body: any) => apiPatch('/profile', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['me'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    },
  });

  const del = useMutation({
    mutationFn: () => apiDelete('/profile'),
    onSuccess: () => {
      clearToken();
      onLogout();
      navigate('/login');
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate({
      username,
      monthly_burn: Number(burn) || 0,
      bank_balance: Number(bank) || 0,
    });
  }

  function logout() {
    clearToken();
    onLogout();
    navigate('/login');
  }

  if (isLoading || !data) return <p className="text-center text-neutral-500 pt-8">Loading…</p>;

  return (
    <div className="max-w-md mx-auto space-y-6">
      <h1 className="text-xl font-semibold">Profile</h1>

      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="text-sm">Username</span>
          <input value={username} onChange={(e) => setUsername(e.target.value)} required />
        </label>
        <label className="block">
          <span className="text-sm">Monthly burn (€/month)</span>
          <input type="number" value={burn} onChange={(e) => setBurn(e.target.value)} required />
        </label>
        <label className="block">
          <span className="text-sm">Bank balance (€)</span>
          <input type="number" value={bank} onChange={(e) => setBank(e.target.value)} required />
        </label>
        <button
          disabled={save.isPending}
          className="px-3 py-2 rounded bg-runway-green text-white text-sm disabled:opacity-50"
        >
          {save.isPending ? 'Saving…' : saved ? 'Saved ✓' : 'Save'}
        </button>
      </form>

      <div className="text-sm text-neutral-500">
        Account email: <span className="text-neutral-900 dark:text-neutral-100">{data.user.email}</span>
      </div>

      <button onClick={logout} className="text-sm underline text-neutral-500">
        Log out
      </button>

      <div className="border border-runway-red rounded p-3 mt-8">
        <h2 className="text-sm font-semibold text-runway-red mb-2">Danger zone</h2>
        <p className="text-xs text-neutral-500 mb-2">Deletes your account and all data.</p>
        <button
          onClick={() => {
            if (confirm('Delete account permanently?')) del.mutate();
          }}
          className="px-3 py-1.5 rounded bg-runway-red text-white text-sm"
        >
          Delete account
        </button>
      </div>
    </div>
  );
}
