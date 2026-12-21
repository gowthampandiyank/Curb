/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { Check, ShieldAlert, Undo2, WifiOff, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { CurbAccountsTab } from './components/curb/CurbAccountsTab';
import { CurbAddModal } from './components/curb/CurbAddModal';
import { CurbAdvisorTab } from './components/curb/CurbAdvisorTab';
import { CurbAuditLogTab } from './components/curb/CurbAuditLogTab';
import { CurbBillsFamilyTab } from './components/curb/CurbBillsFamilyTab';
import { CurbExpensesQrTab } from './components/curb/CurbExpensesQrTab';
import { CurbAnalysisTab, CurbGoalsTab, CurbHelpTab } from './components/curb/CurbExtraTabs';
import { CurbLoansTab } from './components/curb/CurbLoansTab';
import { CurbTabSkeleton } from './components/curb/CurbMotionPrimitives';
import { CurbNav, CurbSidebar } from './components/curb/CurbNav';
import { CurbOverviewTab } from './components/curb/CurbOverviewTab';
import { CurbRemindersTab } from './components/curb/CurbRemindersTab';
import { CurbSearchModal } from './components/curb/CurbSearchModal';
import { CurbSplashLoader } from './components/curb/CurbSplashLoader';
import { GlobalFilterBar } from './components/curb/GlobalFilterBar';
import { PreLoginGate } from './components/curb/PreLoginGate';
import { QuickPayModal } from './components/curb/QuickPayModal';
import { MismatchAlertModal, StepUpTotpModal } from './components/curb/SecurityModals';
import { CurbProvider, useCurb } from './context/CurbContext';
import { CurbExtrasProvider, useCurbExtras } from './context/CurbExtrasContext';
import { SecurityProvider, useSecurity } from './context/SecurityContext';
import { ThemeProvider } from './context/ThemeContext';
import type { CurbTabId, CurbTransaction } from './types/curb';

const CurbShell: React.FC = () => {
  const { toastMessage, clearToast, selectedDate, showToast } = useCurb();
  const {
    discreetMode,
    tabBlurred,
    undoItem,
    runUndo,
    clearUndo,
    celebrationMsg,
    offlineEntries,
    clearOfflineQueue,
  } = useCurbExtras();
  const { booting, isVaultUnlocked, deviceBlocked } = useSecurity();

  const [activeTab, setActiveTab] = useState<CurbTabId>('overview');
  const [tabLoading, setTabLoading] = useState(false);
  const [loansPendingOnly, setLoansPendingOnly] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [presetQr, setPresetQr] = useState(false);
  const [editingTx, setEditingTx] = useState<CurbTransaction | null>(null);

  const switchTab = (next: CurbTabId) => {
    if (next === activeTab) return;
    if (next !== 'loans') setLoansPendingOnly(false);
    setTabLoading(true);
    setActiveTab(next);
    window.setTimeout(() => setTabLoading(false), 160);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (booting) {
    return <CurbSplashLoader ready={false} />;
  }

  if (!isVaultUnlocked || deviceBlocked) {
    return (
      <>
        <CurbSplashLoader ready />
        <PreLoginGate />
        <MismatchAlertModal />
      </>
    );
  }

  const handleOpenAdd = (qr = false) => {
    setEditingTx(null);
    setPresetQr(qr);
    setAddOpen(true);
  };

  const handleEditTx = (tx: CurbTransaction) => {
    setEditingTx(tx);
    setPresetQr(Boolean(tx.isQrPayment));
    setAddOpen(true);
  };

  const showFilterBar = ['overview', 'loans', 'bills', 'expenses'].includes(activeTab);

  return (
    <div
      data-curb-flat="true"
      className={`flex min-h-screen bg-[var(--bg)] text-[var(--fg)] ${discreetMode ? 'curb-discreet' : ''} ${
        tabBlurred ? 'curb-tab-blurred' : ''
      }`}
    >
      <CurbSplashLoader ready />

      {/* Left Sidebar: 240px desktop (>=1200px), 72px icon rail tablet (768-1199px) */}
      <CurbSidebar activeTab={activeTab} onTabChange={switchTab} />

      {/* Right Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <OfflineIndicator />

        <CurbNav
          activeTab={activeTab}
          onTabChange={switchTab}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenAdd={handleOpenAdd}
        />

        {showFilterBar && <GlobalFilterBar />}

        <div className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 pt-6 md:px-6 md:pb-10">
          {offlineEntries.length > 0 && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-subtle)] px-4 py-3 text-xs text-[var(--fg)]">
              <span className="inline-flex items-center gap-2">
                <WifiOff className="h-4 w-4 shrink-0 text-[#7C5CE0]" strokeWidth={1.75} />
                {offlineEntries.length} offline log{offlineEntries.length > 1 ? 's' : ''} queued locally — ready to sync.
              </span>
              <button
                type="button"
                onClick={() => {
                  clearOfflineQueue();
                  showToast('Offline entries synced with local ledger.');
                }}
                className="curb-btn-primary text-xs"
              >
                Sync Now
              </button>
            </div>
          )}

          <main>
            {tabLoading ? (
              <CurbTabSkeleton />
            ) : (
              <>
                {activeTab === 'overview' && (
                  <CurbOverviewTab
                    onNavigate={switchTab}
                    onNavigatePendingLoans={() => {
                      setLoansPendingOnly(true);
                      switchTab('loans');
                    }}
                    onEditTx={handleEditTx}
                    onOpenQr={() => handleOpenAdd(true)}
                  />
                )}
                {activeTab === 'accounts' && <CurbAccountsTab />}
                {activeTab === 'analysis' && <CurbAnalysisTab />}
                {activeTab === 'loans' && (
                  <CurbLoansTab
                    defaultPendingOnly={loansPendingOnly}
                    onClearPendingOnly={() => setLoansPendingOnly(false)}
                  />
                )}
                {activeTab === 'bills' && <CurbBillsFamilyTab />}
                {activeTab === 'expenses' && (
                  <CurbExpensesQrTab onOpenAdd={handleOpenAdd} onEditTx={handleEditTx} />
                )}
                {activeTab === 'goals' && <CurbGoalsTab onNavigate={switchTab} />}
                {activeTab === 'reminders' && <CurbRemindersTab onNavigate={switchTab} />}
                {activeTab === 'advisor' && <CurbAdvisorTab />}
                {activeTab === 'audit' && <CurbAuditLogTab />}
                {activeTab === 'help' && <CurbHelpTab onNavigate={switchTab} />}
              </>
            )}
          </main>

          {/* Demo Bank Linking Disclaimer */}
          <footer className="mt-8 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <div className="flex flex-wrap items-center justify-center gap-2 text-center text-[11px] text-[var(--fg-muted)]">
              <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-[#7C5CE0]" strokeWidth={1.75} />
              <span>
                Demo disclaimer: Bank &amp; card linking uses user-entered/imported statement data or safe mock accounts. No real banking credentials or raw card CVVs are collected or stored.
              </span>
            </div>
          </footer>
        </div>
      </div>

      {/* Modals */}
      <CurbAddModal
        isOpen={addOpen}
        editingTx={editingTx}
        presetQr={presetQr}
        defaultDate={selectedDate || undefined}
        onClose={() => {
          setAddOpen(false);
          setEditingTx(null);
        }}
      />

      <CurbSearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        onEditTx={handleEditTx}
        onNavigate={switchTab}
      />

      <QuickPayModal />
      <StepUpTotpModal />
      <MismatchAlertModal />

      {/* Flat Celebration Banner */}
      {celebrationMsg && (
        <div className="curb-toast-enter fixed left-1/2 top-20 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-xs font-semibold text-[var(--fg)]">
          <Check className="h-4 w-4 shrink-0 text-[#7C5CE0]" strokeWidth={1.75} />
          <span>{celebrationMsg}</span>
        </div>
      )}

      {/* Undo Toast (180ms fade) */}
      {undoItem && (
        <div className="curb-toast-enter fixed bottom-24 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-[6px] border border-[#7C5CE0] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--fg)] md:bottom-8">
          <span>{undoItem.label}</span>
          <button
            type="button"
            onClick={runUndo}
            className="curb-compact-btn inline-flex min-h-[36px] items-center gap-1 rounded-[6px] bg-[#7C5CE0] px-3 text-xs font-semibold text-white"
          >
            <Undo2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            Undo
          </button>
          <button
            type="button"
            onClick={clearUndo}
            className="curb-compact-btn flex h-9 w-9 items-center justify-center rounded-[6px] text-[var(--fg-muted)]"
            aria-label="Dismiss undo"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Toast Notification (180ms fade) */}
      {toastMessage && (
        <div className="curb-toast-enter fixed bottom-20 left-1/2 z-50 flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-[6px] border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--fg)] md:bottom-6">
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={clearToast}
            className="curb-compact-btn flex h-9 w-9 items-center justify-center rounded-[6px] text-[var(--fg-muted)]"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <SecurityProvider>
          <CurbProvider>
            <CurbExtrasProvider>
              <CurbShell />
            </CurbExtrasProvider>
          </CurbProvider>
        </SecurityProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
