import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  Download,
  LayoutGrid,
  LogIn,
  LogOut,
  Plus,
  Receipt,
  Search,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { TabId } from '../types';

const TABS: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'accounts', label: 'Accounts', icon: Wallet },
  { id: 'expenses', label: 'Expenses', icon: Receipt },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
];

interface TopNavProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  onOpenSearch: () => void;
  onOpenAdd: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  activeTab,
  onTabChange,
  onOpenSearch,
  onOpenAdd,
}) => {
  const { user, isCloudMode, signIn, signOutUser } = useFinance();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [menuOpen, setMenuOpen] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    if (menuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [menuOpen]);

  const displayName = user?.displayName || 'Guest Workspace';
  const displayEmail = user?.email || 'Local mode · Sign in to sync';
  const initials = (user?.displayName || 'FF')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#1b1b20]/80 bg-[#09090B]/90 backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onTabChange('overview')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD] rounded-xl"
          >
            <svg viewBox="0 0 32 32" className="h-7 w-7 shrink-0" aria-hidden="true">
              <rect x="12" y="3" width="16" height="9.5" rx="4.75" fill="#F4F4F5" />
              <rect x="4" y="16" width="16" height="9.5" rx="4.75" fill="#C4B5FD" />
              <circle cx="24" cy="23.5" r="4" fill="#6EE7B7" />
            </svg>
            <span className="text-[22px] font-bold tracking-tight text-white">FinFlow</span>
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-1 rounded-full border border-[#232329] bg-[#141416] p-1"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`whitespace-nowrap shrink-0 rounded-full px-5 py-2 text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD] ${
                    active
                      ? 'bg-white text-[#09090B] font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Search transactions"
              title="Search (⌘K)"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#232329] bg-[#141416] text-zinc-300 transition hover:border-zinc-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
            >
              <Search className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onOpenAdd}
              className="hidden sm:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#09090B] transition hover:bg-zinc-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
            >
              <Plus className="h-4 w-4" />
              Add Expense
            </button>

            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2.5 rounded-full border border-[#232329] bg-[#141416] py-1 pl-1 pr-3 transition hover:border-zinc-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C4B5FD]"
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#C4B5FD]/20 text-xs font-bold text-[#C4B5FD]">
                    {initials}
                  </div>
                )}
                <div className="hidden lg:flex flex-col items-start text-left leading-tight max-w-[140px]">
                  <span className="truncate w-full text-xs font-semibold text-white">
                    {displayName}
                  </span>
                  <span className="truncate w-full text-[11px] text-zinc-400">
                    {isCloudMode ? user?.email : 'Sign in to sync'}
                  </span>
                </div>
                <ChevronDown className="hidden lg:block h-3.5 w-3.5 text-zinc-400" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-[#232329] bg-[#141416] p-2 shadow-2xl">
                  <div className="px-3 py-2.5 border-b border-[#232329]">
                    <p className="text-sm font-semibold text-white truncate">{displayName}</p>
                    <p className="text-xs text-zinc-400 truncate mt-0.5">{displayEmail}</p>
                  </div>

                  {!isInstalled && (isInstallable || isIOS) && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        if (isInstallable) {
                          void install();
                        } else {
                          setShowIOSGuide(true);
                        }
                      }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-200 transition hover:bg-[#1c1c21]"
                    >
                      <Download className="h-4 w-4 text-[#C4B5FD]" />
                      {isInstallable ? 'Install App' : 'Install on iOS'}
                    </button>
                  )}

                  {isCloudMode ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void signOutUser();
                      }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-zinc-200 transition hover:bg-[#1c1c21]"
                    >
                      <LogOut className="h-4 w-4 text-zinc-400" />
                      Sign out
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        void signIn();
                      }}
                      className="mt-1 flex w-full items-center gap-2.5 rounded-xl bg-white/95 px-3 py-2 text-sm font-semibold text-[#09090B] transition hover:bg-white"
                    >
                      <LogIn className="h-4 w-4" />
                      Sign in with Google
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#232329] bg-[#0e0e11]/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-md"
      >
        <div className="grid grid-cols-4 gap-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition ${
                  active ? 'text-[#C4B5FD]' : 'text-zinc-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <button
        type="button"
        onClick={onOpenAdd}
        aria-label="Quick add expense"
        className="md:hidden fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#C4B5FD] text-[#09090B] shadow-xl shadow-black/50 transition active:scale-95"
      >
        <Plus className="h-6 w-6 stroke-[2.5]" />
      </button>

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="bento-card w-full max-w-sm p-6">
            <h3 className="text-base font-semibold text-white">Install FinFlow on iOS</h3>
            <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
              Tap the <strong className="text-zinc-200">Share</strong> button in Safari, then
              scroll down and choose <strong className="text-zinc-200">Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-5 w-full rounded-full bg-white py-2.5 text-sm font-semibold text-[#09090B]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
