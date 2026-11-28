import { useMemo, useState } from 'react';
import { Bell, Calendar, CheckCheck, Compass, Megaphone, PackageSearch } from 'lucide-react';
import { useCampus } from '../../context/CampusContext.tsx';
import type { NotificationItem } from '../../types/campus.ts';

type FilterType = 'all' | NotificationItem['type'];

const FILTER_TABS: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'class', label: 'Classes' },
  { id: 'event', label: 'Events' },
  { id: 'lost_found', label: 'Lost & Found' },
  { id: 'announcement', label: 'Announcements' },
];

export function NotificationsView() {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useCampus();
  const [filter, setFilter] = useState<FilterType>('all');

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const filtered = useMemo(() => {
    if (filter === 'all') return notifications;
    return notifications.filter((n) => n.type === filter);
  }, [notifications, filter]);

  const iconFor = (type: NotificationItem['type']) => {
    if (type === 'class') return Calendar;
    if (type === 'event') return Compass;
    if (type === 'lost_found') return PackageSearch;
    return Megaphone;
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Notification Center</h2>
          <p className="text-sm text-[#94A3B8] mt-0.5 tabular-nums">
            {unreadCount} unread <span aria-hidden="true">·</span> {notifications.length} total
          </p>
        </div>

        <button
          type="button"
          disabled={unreadCount === 0}
          onClick={markAllNotificationsRead}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#232838] bg-[#12151E] hover:bg-[#181C28] text-white disabled:opacity-40 whitespace-nowrap self-start sm:self-auto"
        >
          <CheckCheck className="w-4 h-4 text-[#818CF8]" />
          <span>Mark All Read</span>
        </button>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {FILTER_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
              filter === t.id
                ? 'bg-[#6366F1] border-[#6366F1] text-white'
                : 'bg-[#12151E] border-[#232838] text-[#94A3B8] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-[#12151E] border border-[#232838] rounded-xl p-12 text-center space-y-2.5">
          <Bell className="w-7 h-7 text-[#6366F1] mx-auto" />
          <h3 className="text-base font-semibold text-white">No notifications in this view</h3>
          <p className="text-sm text-[#94A3B8]">
            Updates about upcoming classes, events, and claims will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-[#12151E] border border-[#232838] rounded-xl divide-y divide-[#232838]">
          {filtered.map((item) => {
            const Icon = iconFor(item.type);
            return (
              <div
                key={item.id}
                className={`p-4 sm:p-5 flex items-start justify-between gap-4 transition-colors ${
                  item.isRead ? 'opacity-75' : 'bg-[#181C28]/50'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#0B0D12] border border-[#232838] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#818CF8]" />
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                      <span
                        className={`text-[11px] font-medium ${
                          item.isRead ? 'text-[#64748B]' : 'text-[#818CF8]'
                        }`}
                      >
                        {item.isRead ? 'Read' : 'Unread'}
                      </span>
                    </div>
                    <p className="text-xs text-[#94A3B8] leading-relaxed">{item.message}</p>
                    <p className="text-[11px] text-[#64748B]">{item.createdAtLabel}</p>
                  </div>
                </div>

                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => markNotificationRead(item.id)}
                    className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#232838] text-[#CBD5E1] hover:bg-[#181C28] whitespace-nowrap shrink-0"
                  >
                    Mark read
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
