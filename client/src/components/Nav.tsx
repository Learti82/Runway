import { NavLink } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiGet } from '../lib/api';
import ThemeToggle from './ThemeToggle';

interface DashboardData {
  overdue_invoices: any[];
}

const tabs = [
  { to: '/', label: 'Home', end: true },
  { to: '/clients', label: 'Clients' },
  { to: '/invoices', label: 'Invoices' },
  { to: '/pipeline', label: 'Pipeline' },
  { to: '/profile', label: 'Profile' },
];

export default function Nav() {
  const { data } = useQuery({
    queryKey: ['dashboard-nav'],
    queryFn: () => apiGet<DashboardData>('/dashboard'),
    refetchInterval: 30_000,
  });
  const overdueCount = data?.overdue_invoices?.length || 0;

  return (
    <>
      <header className="hidden md:flex items-center justify-between max-w-3xl mx-auto px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center gap-4">
          <span className="text-lg font-semibold">Runway</span>
          <nav className="flex gap-1">
            {tabs.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.end}
                className={({ isActive }) =>
                  `px-3 py-1.5 rounded text-sm flex items-center gap-1 ${
                    isActive
                      ? 'bg-neutral-200 dark:bg-neutral-800'
                      : 'hover:bg-neutral-100 dark:hover:bg-neutral-900'
                  }`
                }
              >
                {t.label}
                {t.to === '/invoices' && overdueCount > 0 && (
                  <span className="bg-runway-red text-white text-xs rounded-full px-1.5 leading-5">
                    {overdueCount}
                  </span>
                )}
              </NavLink>
            ))}
          </nav>
        </div>
        <ThemeToggle />
      </header>

      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
        <span className="text-lg font-semibold">Runway</span>
        <ThemeToggle />
      </header>

      <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white dark:bg-neutral-950 border-t border-neutral-200 dark:border-neutral-800 flex">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.end}
            className={({ isActive }) =>
              `flex-1 text-center py-3 text-xs relative ${
                isActive
                  ? 'text-runway-green font-medium'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`
            }
          >
            {t.label}
            {t.to === '/invoices' && overdueCount > 0 && (
              <span className="absolute top-1.5 right-1/2 translate-x-6 bg-runway-red text-white text-[10px] rounded-full px-1.5 leading-4">
                {overdueCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
