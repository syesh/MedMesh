import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { StatusBadge } from '../components/ui/StatusBadge';
import { EmptyState } from '../components/ui/EmptyState';

export function NotificationsPage() {
  const { analytics, toggleNotificationRead, markAllNotificationsRead } = useApp();
  const [filter, setFilter] = useState('all'); // 'all' | 'unread' | 'critical'

  const filtered = useMemo(() => {
    return analytics.notifications.filter((n) => {
      if (filter === 'unread') return !n.read;
      if (filter === 'critical') return n.severity === 'Critical';
      return true;
    });
  }, [analytics.notifications, filter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="inline-flex rounded-lg border border-slate-200/80 bg-white p-0.5">
          {[
            { id: 'all', label: `All (${analytics.notifications.length})` },
            { id: 'unread', label: `Unread (${analytics.kpis.unreadNotificationsCount})` },
            { id: 'critical', label: `Critical (${analytics.kpis.criticalAlertsCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition ${
                filter === tab.id ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={markAllNotificationsRead}
          disabled={analytics.kpis.unreadNotificationsCount === 0}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-navy-900 hover:bg-slate-50 disabled:opacity-40"
        >
          <CheckCheck className="h-4 w-4 text-teal-600" aria-hidden="true" />
          <span>Mark all read</span>
        </button>
      </div>

      <div className="mm-card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={Bell}
              title="All caught up"
              description="No alerts match the selected filter."
            />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filtered.map((notif) => (
              <li
                key={notif.id}
                className={`flex flex-col justify-between gap-3 px-5 py-4 transition sm:flex-row sm:items-center ${
                  notif.read ? 'bg-[#F7F9FB]/60 opacity-75' : 'bg-white hover:bg-[#F7F9FB]'
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={notif.severity} variant="dot" />
                    <span className="text-[11px] text-slate-400">· {notif.category}</span>
                    {!notif.read && <span className="h-1.5 w-1.5 rounded-full bg-teal-500" title="Unread" />}
                  </div>
                  <p className="text-sm font-medium text-navy-900">{notif.title}</p>
                  <p className="text-xs text-slate-500">{notif.message}</p>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => toggleNotificationRead(notif.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-navy-900"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{notif.read ? 'Unread' : 'Read'}</span>
                  </button>
                  <Link
                    to={notif.actionPath}
                    onClick={() => {
                      if (!notif.read) toggleNotificationRead(notif.id);
                    }}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                  >
                    {notif.actionLabel} →
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
