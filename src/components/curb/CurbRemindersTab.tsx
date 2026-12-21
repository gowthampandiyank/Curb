import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellOff,
  BellRing,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Landmark,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { formatDisplayDate, formatINR } from '../../lib/format';
import type { CurbReminderItem, CurbTabId } from '../../types/curb';

interface CurbRemindersTabProps {
  onNavigate: (tab: CurbTabId) => void;
}

const GROUP_META: {
  key: CurbReminderItem['severity'];
  title: string;
  desc: string;
  badgeClass: string;
  cardClass: string;
}[] = [
  {
    key: 'overdue',
    title: 'Overdue / Missed Obligations',
    desc: 'Immediate action recommended to avoid late fees or penalties.',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/35',
    cardClass: 'border-red-500/35 bg-red-500/[0.04]',
  },
  {
    key: 'today',
    title: 'Due Today',
    desc: 'Scheduled for payment today.',
    badgeClass: 'bg-[#F7D469]/15 text-[#F7D469] border-[#F7D469]/35',
    cardClass: 'border-[#F7D469]/30 bg-[#F7D469]/[0.03]',
  },
  {
    key: 'soon',
    title: 'Due Soon (Next 3 Days)',
    desc: 'Keep linked bank accounts funded ahead of auto-debits.',
    badgeClass: 'bg-[#C4A5F5]/15 text-[#C4A5F5] border-[#C4A5F5]/35',
    cardClass: 'border-[#24242C] bg-[#1A1A20]',
  },
  {
    key: 'upcoming',
    title: 'Upcoming',
    desc: 'Future EMIs, card bills, and household recharges.',
    badgeClass: 'bg-[#63C5F2]/15 text-[#63C5F2] border-[#63C5F2]/30',
    cardClass: 'border-[#24242C] bg-[#1A1A20]',
  },
];

function sourceTargetTab(type: CurbReminderItem['sourceType']): CurbTabId {
  if (type === 'loan') return 'loans';
  if (type === 'card') return 'accounts';
  return 'bills';
}

function sourceIcon(type: CurbReminderItem['sourceType']) {
  if (type === 'loan') return Landmark;
  if (type === 'card') return CreditCard;
  return Zap;
}

export const CurbRemindersTab: React.FC<CurbRemindersTabProps> = ({ onNavigate }) => {
  const {
    state,
    reminders,
    dismissReminder,
    restoreReminders,
    setNotificationsEnabled,
    showToast,
  } = useCurb();

  const [permState, setPermState] = useState<string>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const activeReminders = useMemo(
    () => reminders.filter((r) => !state.dismissedReminderIds.includes(r.id)),
    [reminders, state.dismissedReminderIds],
  );

  const dismissedCount = reminders.length - activeReminders.length;

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications are not supported on this device.');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setPermState(result);
      if (result === 'granted') {
        setNotificationsEnabled(true);
        showToast('Browser reminders enabled.');
      } else {
        setNotificationsEnabled(false);
        showToast('Notification permission denied. In-app banners remain active.');
      }
    } catch {
      showToast('Could not request notification permission.');
    }
  };

  const handleTestNotification = () => {
    const overdue = activeReminders.filter((r) => r.severity === 'overdue');
    const summary =
      overdue.length > 0
        ? `${overdue.length} overdue obligation(s) totaling ${formatINR(overdue.reduce((s, r) => s + r.amount, 0))}`
        : `${activeReminders.length} upcoming payment reminder(s) tracked in Curb.`;

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification('Curb Payment Alert', { body: summary, icon: `${import.meta.env.BASE_URL}pwa-192x192.png` });
    }
    showToast(`Alert preview: ${summary}`);
  };

  return (
    <div className="space-y-4">
      {/* Notification Permission Banner */}
      <section className="bento-card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#C4A5F5]/15 text-[#C4A5F5]">
              {state.notificationsEnabled && permState === 'granted' ? (
                <BellRing className="h-5 w-5" />
              ) : (
                <Bell className="h-5 w-5" />
              )}
            </span>
            <div>
              <h2 className="text-base font-semibold text-white">Reminders & Intimations</h2>
              <p className="mt-0.5 text-xs text-[#8E8E9A]">
                Centralized alerts for loan EMIs, credit card bills, electricity, and family recharges.
                Status:{' '}
                <span className="font-semibold text-[#D4D4D8] capitalize">
                  {permState === 'granted'
                    ? 'Browser notifications allowed'
                    : permState === 'denied'
                      ? 'Blocked (using in-app alerts)'
                      : permState === 'unsupported'
                        ? 'In-app alerts only'
                        : 'Not enabled yet'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {permState !== 'granted' && permState !== 'unsupported' && (
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#C4A5F5] px-4 py-2 text-xs font-semibold text-[#09090B] hover:bg-[#D4C8FE]"
              >
                <Bell className="h-3.5 w-3.5" />
                Enable Browser Alerts
              </button>
            )}
            <button
              type="button"
              onClick={handleTestNotification}
              className="rounded-full border border-[#24242C] bg-[#1A1A20] px-4 py-2 text-xs font-semibold text-white hover:bg-[#23232B]"
            >
              Send Test Alert
            </button>
            {dismissedCount > 0 && (
              <button
                type="button"
                onClick={restoreReminders}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#24242C] bg-[#1A1A20] px-3.5 py-2 text-xs text-[#9A9AA6] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restore ({dismissedCount})
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Alert Groups */}
      {activeReminders.length === 0 ? (
        <section className="bento-card p-10 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-[#5EE3A1]" />
          <p className="mt-3 text-sm font-semibold text-white">All caught up</p>
          <p className="mt-1 text-xs text-[#8E8E9A]">
            No active pending reminders right now.
          </p>
        </section>
      ) : (
        GROUP_META.map((group) => {
          const items = activeReminders.filter((r) => r.severity === group.key);
          if (items.length === 0) return null;
          return (
            <section key={group.key} className="bento-card p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    {group.key === 'overdue' ? (
                      <AlertTriangle className="h-4 w-4 text-red-400" />
                    ) : (
                      <CalendarClock className="h-4 w-4 text-[#C4A5F5]" />
                    )}
                    {group.title}
                  </h3>
                  <p className="text-xs text-[#8E8E9A]">{group.desc}</p>
                </div>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${group.badgeClass}`}
                >
                  {items.length} · {formatINR(items.reduce((s, i) => s + i.amount, 0))}
                </span>
              </div>

              <div className="space-y-2.5">
                {items.map((item) => {
                  const Icon = sourceIcon(item.sourceType);
                  return (
                    <div
                      key={item.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-[18px] border p-3.5 ${group.cardClass}`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#18181E] text-[#D4D4D8]">
                          <Icon className="h-4.5 w-4.5" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                          <p className="truncate text-xs text-[#8E8E9A]">
                            {item.subtitle} · Due {formatDisplayDate(item.dueDate)} ·{' '}
                            {item.daysUntilDue < 0
                              ? `${Math.abs(item.daysUntilDue)}d overdue`
                              : item.daysUntilDue === 0
                                ? 'Today'
                                : `In ${item.daysUntilDue}d`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="mr-1 text-base font-bold text-white tabular-nums">
                          {formatINR(item.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onNavigate(sourceTargetTab(item.sourceType))}
                          className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#09090B] hover:bg-[#E4E4E7]"
                        >
                          Go Pay
                          <ArrowRight className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => dismissReminder(item.id)}
                          className="rounded-full border border-[#24242C] p-1.5 text-[#8E8E9A] hover:text-white"
                          title="Dismiss alert"
                          aria-label={`Dismiss ${item.title}`}
                        >
                          <BellOff className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
};
