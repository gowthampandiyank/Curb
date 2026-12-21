import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  ChevronDown,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Home,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Plus,
  QrCode,
  Receipt,
  RotateCcw,
  ScanEye,
  Search,
  Settings,
  Sparkles,
  Target,
  Trash2,
  User,
  Users,
  X,
} from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { useCurbExtras } from '../../context/CurbExtrasContext';
import { useSecurity } from '../../context/SecurityContext';
import { ThemeToggle } from '../../context/ThemeContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import type { CurbTabId } from '../../types/curb';
import { CurbAvatar, CurbShieldMark } from './CurbMotionPrimitives';

export interface NavItemDef {
  id: CurbTabId;
  label: string;
  shortLabel: string;
  group: 'MAIN' | 'FEATURES' | 'TOOLS';
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

export const SIDEBAR_NAV_ITEMS: NavItemDef[] = [
  { id: 'overview', label: 'Dashboard', shortLabel: 'Home', group: 'MAIN', icon: LayoutDashboard },
  { id: 'accounts', label: 'Accounts', shortLabel: 'Accounts', group: 'MAIN', icon: CreditCard },
  { id: 'expenses', label: 'Transactions', shortLabel: 'Transactions', group: 'MAIN', icon: Receipt },
  { id: 'analysis', label: 'Analysis', shortLabel: 'Analysis', group: 'MAIN', icon: BarChart3 },
  { id: 'loans', label: 'Pay & Loans', shortLabel: 'Loans', group: 'MAIN', icon: Landmark },
  { id: 'bills', label: 'Bills', shortLabel: 'Bills', group: 'MAIN', icon: Users },
  { id: 'goals', label: 'Goals', shortLabel: 'Goals', group: 'FEATURES', icon: Target },
  { id: 'advisor', label: 'AI Advisor', shortLabel: 'AI Advisor', group: 'FEATURES', icon: Sparkles },
  { id: 'audit', label: 'Settings', shortLabel: 'Settings', group: 'TOOLS', icon: Settings },
  { id: 'help', label: 'Help', shortLabel: 'Help', group: 'TOOLS', icon: HelpCircle },
];

export const PAGE_TITLES: Record<CurbTabId, string> = {
  overview: 'Dashboard',
  accounts: 'Accounts',
  expenses: 'Transactions',
  analysis: 'Analysis',
  loans: 'Pay & Loans',
  bills: 'Bills',
  goals: 'Goals',
  reminders: 'Notifications',
  advisor: 'AI Advisor',
  audit: 'Settings',
  help: 'Help',
};

const GROUPS: ('MAIN' | 'FEATURES' | 'TOOLS')[] = ['MAIN', 'FEATURES', 'TOOLS'];

interface CurbNavProps {
  activeTab: CurbTabId;
  onTabChange: (tab: CurbTabId) => void;
  onOpenSearch: () => void;
  onOpenAdd: (presetQr?: boolean) => void;
}

export const CurbLogo: React.FC<{ variant?: 'tile' | 'mono' }> = ({ variant = 'tile' }) => (
  <CurbShieldMark className="h-8 w-8 shrink-0" variant={variant} />
);

export const CurbSidebar: React.FC<{
  activeTab: CurbTabId;
  onTabChange: (tab: CurbTabId) => void;
}> = ({ activeTab, onTabChange }) => {
  const { unreadReminderCount } = useCurb();

  return (
    <>
      {/* Desktop Left Sidebar (240px wide at >= 1200px) */}
      <aside
        aria-label="Primary sidebar navigation"
        className="hidden min-[1200px]:flex min-[1200px]:w-[240px] min-[1200px]:shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface)] sticky top-0 h-screen"
      >
        <div className="flex h-16 items-center gap-2.5 border-b border-[var(--border)] px-5">
          <button
            type="button"
            onClick={() => onTabChange('overview')}
            className="curb-compact-btn flex items-center gap-2.5 text-left"
          >
            <CurbLogo variant="tile" />
            <span className="text-lg font-bold tracking-tight text-[var(--fg)]">Curb</span>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {GROUPS.map((group) => {
            const items = SIDEBAR_NAV_ITEMS.filter((it) => it.group === group);
            return (
              <div key={group}>
                <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[var(--fg-subtle)]">
                  {group}
                </p>
                <div className="space-y-1">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onTabChange(item.id)}
                        aria-current={active ? 'page' : undefined}
                        className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-[6px] border px-3 text-sm font-medium ${
                          active
                            ? 'border-[#7C5CE0] bg-[#7C5CE0] text-white'
                            : 'border-transparent bg-transparent text-[var(--fg)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.id === 'goals' && unreadReminderCount > 0 && (
                          <span
                            className={`rounded-[4px] px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                              active
                                ? 'bg-white text-[#7C5CE0]'
                                : 'bg-[#7C5CE0] text-white'
                            }`}
                          >
                            {unreadReminderCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-[var(--border)] p-4">
          <p className="text-[11px] text-[var(--fg-muted)] leading-relaxed">
            Flat 3-color ledger. Demo / CSV-imported data only.
          </p>
        </div>
      </aside>

      {/* Tablet Collapsed Icon Rail (72px wide at 768px - 1199px) */}
      <aside
        aria-label="Compact sidebar navigation"
        className="hidden md:flex min-[1200px]:hidden w-[72px] shrink-0 flex-col items-center border-r border-[var(--border)] bg-[var(--surface)] sticky top-0 h-screen"
      >
        <div className="flex h-16 w-full items-center justify-center border-b border-[var(--border)]">
          <button
            type="button"
            onClick={() => onTabChange('overview')}
            title="Curb Dashboard"
            aria-label="Curb Dashboard"
            className="curb-compact-btn flex h-11 w-11 items-center justify-center rounded-[6px]"
          >
            <CurbLogo variant="tile" />
          </button>
        </div>

        <nav className="flex-1 w-full overflow-y-auto px-2 py-4 flex flex-col items-center gap-1.5">
          {SIDEBAR_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                title={item.label}
                aria-label={item.label}
                aria-current={active ? 'page' : undefined}
                className={`relative flex h-11 w-11 items-center justify-center rounded-[6px] border ${
                  active
                    ? 'border-[#7C5CE0] bg-[#7C5CE0] text-white'
                    : 'border-transparent bg-transparent text-[var(--fg)]'
                }`}
              >
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} />
                {item.id === 'goals' && unreadReminderCount > 0 && (
                  <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#7C5CE0]" />
                )}
              </button>
            );
          })}
        </nav>
      </aside>
    </>
  );
};

export const CurbNav: React.FC<CurbNavProps> = ({
  activeTab,
  onTabChange,
  onOpenSearch,
  onOpenAdd,
}) => {
  const { state, unreadReminderCount, resetDemoData, startFreshZero } = useCurb();
  const { discreetMode, toggleDiscreetMode } = useCurbExtras();
  const {
    security,
    isRevealed,
    toggleRevealSensitive,
    lockVault,
    signOutVault,
  } = useSecurity();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [profileOpen, setProfileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [confirmZero, setConfirmZero] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
        setConfirmZero(false);
      }
    };
    if (profileOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [profileOpen]);

  const pageTitle = PAGE_TITLES[activeTab] || 'Dashboard';

  return (
    <>
      {/* Top Bar — identical structure across Light & Dark */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 md:px-6">
          {/* Left: Mobile logo OR Desktop/Tablet page title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => onTabChange('overview')}
              className="curb-compact-btn flex md:hidden items-center gap-2 shrink-0"
              aria-label="Curb Home"
            >
              <CurbLogo variant="tile" />
              <span className="text-base font-bold text-[var(--fg)]">Curb</span>
            </button>
            <h1 className="hidden md:block truncate text-lg font-bold tracking-tight text-[var(--fg)]">
              {pageTitle}
            </h1>
          </div>

          {/* Center / Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Search (Ctrl+K) */}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search (Ctrl+K)"
              title="Search (Ctrl+K)"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm text-[var(--fg-muted)]"
            >
              <Search className="h-4 w-4 text-[var(--fg)]" strokeWidth={1.75} />
              <span className="hidden min-[1200px]:inline text-xs">Search…</span>
              <kbd className="hidden min-[1200px]:inline rounded-[4px] border border-[var(--border)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--fg-muted)]">
                Ctrl+K
              </kbd>
            </button>

            {/* Theme Toggle (Desktop & Tablet top bar) */}
            <div className="hidden md:block">
              <ThemeToggle compact />
            </div>

            {/* Privacy Blur Eye Toggle */}
            <button
              type="button"
              onClick={toggleDiscreetMode}
              aria-label={discreetMode ? 'Show ₹ amounts' : 'Blur ₹ amounts'}
              title={discreetMode ? 'Privacy blur ON' : 'Blur ₹ amounts'}
              className={`hidden md:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] border ${
                discreetMode
                  ? 'border-[#7C5CE0] bg-[#7C5CE0] text-white'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]'
              }`}
            >
              <ScanEye className="h-4 w-4" strokeWidth={1.75} />
            </button>

            {/* Reveal Sensitive Numbers */}
            <button
              type="button"
              onClick={toggleRevealSensitive}
              aria-label={isRevealed ? 'Mask account numbers' : 'Reveal account numbers'}
              title={isRevealed ? 'Mask numbers' : 'Reveal numbers'}
              className="hidden lg:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
            >
              {isRevealed ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.75} />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.75} />
              )}
            </button>

            {/* Notifications Bell */}
            <button
              type="button"
              onClick={() => onTabChange('reminders')}
              aria-label="Notifications"
              title="Notifications"
              className={`relative hidden md:inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[6px] border ${
                activeTab === 'reminders'
                  ? 'border-[#7C5CE0] bg-[#7C5CE0] text-white'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]'
              }`}
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} />
              {unreadReminderCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-[4px] bg-[#7C5CE0] px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadReminderCount}
                </span>
              )}
            </button>

            {/* Quick + Add (Desktop / Tablet) */}
            <button
              type="button"
              onClick={() => onOpenAdd(false)}
              className="hidden md:inline-flex min-h-[44px] items-center gap-1.5 rounded-[6px] border border-[#7C5CE0] bg-[#7C5CE0] px-3.5 text-sm font-semibold text-white"
            >
              <Plus className="h-4 w-4" strokeWidth={1.75} />
              <span>Add</span>
            </button>

            {/* Profile Avatar Menu (Desktop, Tablet & Mobile top bar) */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-label="Profile menu"
                aria-expanded={profileOpen}
                className="flex min-h-[44px] items-center gap-2 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-2"
              >
                <CurbAvatar name={state.profileName} size="sm" />
                <span className="hidden min-[1200px]:inline max-w-[90px] truncate text-xs font-medium text-[var(--fg)]">
                  {state.profileName.split(' ')[0]}
                </span>
                <ChevronDown className="hidden md:block h-3.5 w-3.5 text-[var(--fg-muted)]" strokeWidth={1.75} />
              </button>

              {profileOpen && (
                <div className="curb-modal-enter absolute right-0 mt-2 w-72 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] p-3 z-50">
                  <div className="flex items-center gap-3 border-b border-[var(--border)] pb-3">
                    <CurbAvatar name={state.profileName} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[var(--fg)]">{state.profileName}</p>
                      <p className="truncate text-xs text-[var(--fg-muted)]">
                        {security?.registeredLoginEmail || state.profileEmail}
                      </p>
                    </div>
                  </div>

                  <div className="py-3 border-b border-[var(--border)]">
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
                      Theme
                    </p>
                    <ThemeToggle fullWidth />
                  </div>

                  <div className="pt-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onTabChange('audit');
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[6px] px-3 text-sm text-[var(--fg)]"
                    >
                      <Settings className="h-4 w-4 text-[var(--fg-muted)]" strokeWidth={1.75} />
                      Profile &amp; Settings
                    </button>

                    {!isInstalled && (isInstallable || isIOS) && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          if (isInstallable) void install();
                          else setShowIOSGuide(true);
                        }}
                        className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[6px] px-3 text-sm text-[var(--fg)]"
                      >
                        <Download className="h-4 w-4 text-[#7C5CE0]" strokeWidth={1.75} />
                        {isInstallable ? 'Install Curb App' : 'Install on iOS'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        resetDemoData();
                        setProfileOpen(false);
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[6px] px-3 text-sm text-[var(--fg)]"
                    >
                      <RotateCcw className="h-4 w-4 text-[var(--fg-muted)]" strokeWidth={1.75} />
                      Reset Demo Data
                    </button>

                    {confirmZero ? (
                      <div className="rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] p-2.5">
                        <p className="text-xs text-[var(--fg)]">Clear all demo entries to zero?</p>
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              startFreshZero();
                              setConfirmZero(false);
                              setProfileOpen(false);
                            }}
                            className="curb-btn-destructive flex-1 text-xs"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmZero(false)}
                            className="curb-btn-secondary flex-1 text-xs"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmZero(true)}
                        className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[6px] px-3 text-sm text-[var(--fg)]"
                      >
                        <Trash2 className="h-4 w-4 text-[var(--fg-muted)]" strokeWidth={1.75} />
                        Start Fresh (Zero)
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void lockVault('Manual lock');
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[6px] px-3 text-sm text-[var(--fg)]"
                    >
                      <Lock className="h-4 w-4 text-[var(--fg-muted)]" strokeWidth={1.75} />
                      Lock Vault
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void signOutVault();
                      }}
                      className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[6px] px-3 text-sm font-medium text-[#7C5CE0]"
                    >
                      <LogOut className="h-4 w-4" strokeWidth={1.75} />
                      Sign Out (View Login Page)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar: Home, Transactions, + Add, AI Advisor, Profile */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] px-2 pt-1.5 pb-[max(env(safe-area-inset-bottom),8px)]"
      >
        <div className="grid grid-cols-5 gap-1">
          <button
            type="button"
            onClick={() => onTabChange('overview')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium ${
              activeTab === 'overview' ? 'text-[#7C5CE0]' : 'text-[var(--fg-muted)]'
            }`}
          >
            <Home className="h-5 w-5" strokeWidth={1.75} />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('expenses')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium ${
              activeTab === 'expenses' ? 'text-[#7C5CE0]' : 'text-[var(--fg-muted)]'
            }`}
          >
            <Receipt className="h-5 w-5" strokeWidth={1.75} />
            <span>Txns</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenAdd(false)}
            aria-label="Add entry"
            className="flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[6px] border border-[#7C5CE0] bg-[#7C5CE0] text-[10px] font-semibold text-white"
          >
            <Plus className="h-5 w-5" strokeWidth={1.75} />
            <span>Add</span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('advisor')}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium ${
              activeTab === 'advisor' ? 'text-[#7C5CE0]' : 'text-[var(--fg-muted)]'
            }`}
          >
            <Sparkles className="h-5 w-5" strokeWidth={1.75} />
            <span>Advisor</span>
          </button>

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="Profile and more"
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[6px] text-[10px] font-medium ${
              ['accounts', 'analysis', 'loans', 'bills', 'goals', 'reminders', 'audit', 'help'].includes(
                activeTab,
              )
                ? 'text-[#7C5CE0]'
                : 'text-[var(--fg-muted)]'
            }`}
          >
            <User className="h-5 w-5" strokeWidth={1.75} />
            <span>Profile</span>
          </button>
        </div>
      </nav>

      {/* Mobile Profile & "More" Sheet */}
      {moreOpen && (
        <div
          className="curb-modal-enter md:hidden fixed inset-0 z-50 flex items-end bg-[var(--ink)]/70"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full max-h-[85vh] overflow-y-auto rounded-t-[12px] border-t border-[var(--border)] bg-[var(--surface)] p-5 pb-[max(env(safe-area-inset-bottom),24px)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-4">
              <div className="flex items-center gap-3 min-w-0">
                <CurbAvatar name={state.profileName} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--fg)]">{state.profileName}</p>
                  <p className="truncate text-xs text-[var(--fg-muted)]">
                    {security?.registeredLoginEmail || state.profileEmail}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close sheet"
                className="flex h-11 w-11 items-center justify-center rounded-[6px] border border-[var(--border)] text-[var(--fg)]"
              >
                <X className="h-4 w-4" strokeWidth={1.75} />
              </button>
            </div>

            <div className="py-4 border-b border-[var(--border)]">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
                Theme
              </p>
              <ThemeToggle fullWidth />
            </div>

            <div className="py-3 grid grid-cols-1 gap-1.5">
              <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--fg-subtle)]">
                More Modules
              </p>
              {SIDEBAR_NAV_ITEMS.filter(
                (i) => !['overview', 'expenses', 'advisor'].includes(i.id),
              ).map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onTabChange(item.id);
                      setMoreOpen(false);
                    }}
                    className={`flex min-h-[44px] items-center justify-between rounded-[6px] border px-3 text-sm font-medium ${
                      active
                        ? 'border-[#7C5CE0] bg-[#7C5CE0] text-white'
                        : 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4" strokeWidth={1.75} />
                      {item.label}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  onTabChange('reminders');
                  setMoreOpen(false);
                }}
                className={`flex min-h-[44px] items-center justify-between rounded-[6px] border px-3 text-sm font-medium ${
                  activeTab === 'reminders'
                    ? 'border-[#7C5CE0] bg-[#7C5CE0] text-white'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Bell className="h-4 w-4" strokeWidth={1.75} />
                  Notifications
                </span>
                {unreadReminderCount > 0 && (
                  <span className="rounded-[4px] bg-[#7C5CE0] px-2 py-0.5 text-[11px] font-bold text-white">
                    {unreadReminderCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  onOpenAdd(true);
                }}
                className="flex min-h-[44px] items-center gap-2.5 rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--fg)]"
              >
                <QrCode className="h-4 w-4" strokeWidth={1.75} />
                Quick QR Payment Log
              </button>

              <button
                type="button"
                onClick={() => {
                  toggleDiscreetMode();
                }}
                className="flex min-h-[44px] items-center justify-between rounded-[6px] border border-[var(--border)] bg-[var(--surface)] px-3 text-sm font-medium text-[var(--fg)]"
              >
                <span className="flex items-center gap-2.5">
                  <ScanEye className="h-4 w-4" strokeWidth={1.75} />
                  Privacy Blur ₹ Amounts
                </span>
                <span className="text-xs text-[#7C5CE0]">{discreetMode ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  void signOutVault();
                }}
                className="curb-btn-secondary mt-2 w-full"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                Sign Out (View Login Page)
              </button>
            </div>
          </div>
        </div>
      )}

      {showIOSGuide && (
        <div className="curb-modal-enter fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/70 p-4">
          <div className="bento-card w-full max-w-sm p-6">
            <h3 className="text-base font-semibold text-[var(--fg)]">Install Curb on iOS</h3>
            <p className="mt-2 text-sm text-[var(--fg-muted)] leading-relaxed">
              Tap <strong className="text-[var(--fg)]">Share</strong> in Safari, then select{' '}
              <strong className="text-[var(--fg)]">Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="curb-btn-primary mt-5 w-full"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
