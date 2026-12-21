import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_GLOBAL_FILTERS,
  type CurbTransaction,
  type GlobalFilterState,
} from '../types/curb';

export interface UndoPayload {
  label: string;
  restore: () => void;
}

export interface QuickPayPreset {
  mode: 'upi' | 'bank';
  title: string;
  amount: number;
  vpa?: string;
  accountId?: string;
  sourceType?: 'loan' | 'bill' | 'general';
  sourceId?: string;
}

interface OfflineEntry {
  id: string;
  title: string;
  amount: number;
  createdAt: string;
}

const OFFLINE_QUEUE_KEY = 'curb_offline_queue_v1';

interface CurbExtrasContextValue {
  filters: GlobalFilterState;
  setFilters: React.Dispatch<React.SetStateAction<GlobalFilterState>>;
  clearFilters: () => void;

  discreetMode: boolean;
  tabBlurred: boolean;
  toggleDiscreetMode: () => void;

  undoItem: UndoPayload | null;
  pushUndo: (label: string, restore: () => void) => void;
  runUndo: () => void;
  clearUndo: () => void;

  quickPayPreset: QuickPayPreset | null;
  openQuickPay: (preset: QuickPayPreset) => void;
  closeQuickPay: () => void;

  celebrationMsg: string | null;
  celebrate: (msg: string) => void;

  offlineEntries: OfflineEntry[];
  queueOfflineEntry: (title: string, amount: number) => void;
  clearOfflineQueue: () => void;

  // helper for editing transactions from undo/quickpay
  lastDeletedTx: CurbTransaction | null;
  setLastDeletedTx: (tx: CurbTransaction | null) => void;
}

const CurbExtrasContext = createContext<CurbExtrasContextValue | null>(null);

export const CurbExtrasProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [filters, setFilters] = useState<GlobalFilterState>(DEFAULT_GLOBAL_FILTERS);
  const [discreetMode, setDiscreetMode] = useState(false);
  const [tabBlurred, setTabBlurred] = useState(false);
  const [undoItem, setUndoItem] = useState<UndoPayload | null>(null);
  const [quickPayPreset, setQuickPayPreset] = useState<QuickPayPreset | null>(null);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);
  const [lastDeletedTx, setLastDeletedTx] = useState<CurbTransaction | null>(null);
  const [offlineEntries, setOfflineEntries] = useState<OfflineEntry[]>(() => {
    try {
      const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
      return raw ? (JSON.parse(raw) as OfflineEntry[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(offlineEntries));
    } catch {
      // ignore
    }
  }, [offlineEntries]);

  useEffect(() => {
    if (!undoItem) return;
    const t = window.setTimeout(() => setUndoItem(null), 6500);
    return () => window.clearTimeout(t);
  }, [undoItem]);

  useEffect(() => {
    if (!celebrationMsg) return;
    const t = window.setTimeout(() => setCelebrationMsg(null), 4200);
    return () => window.clearTimeout(t);
  }, [celebrationMsg]);

  useEffect(() => {
    const syncVisibility = () => {
      setTabBlurred(document.visibilityState === 'hidden');
    };
    const onBlur = () => setTabBlurred(true);
    const onFocus = () => setTabBlurred(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', syncVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', syncVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  const clearFilters = useCallback(() => setFilters(DEFAULT_GLOBAL_FILTERS), []);
  const toggleDiscreetMode = useCallback(() => setDiscreetMode((v) => !v), []);

  const pushUndo = useCallback((label: string, restore: () => void) => {
    setUndoItem({ label, restore });
  }, []);

  const runUndo = useCallback(() => {
    setUndoItem((cur) => {
      if (cur) cur.restore();
      return null;
    });
  }, []);

  const clearUndo = useCallback(() => setUndoItem(null), []);
  const openQuickPay = useCallback((preset: QuickPayPreset) => setQuickPayPreset(preset), []);
  const closeQuickPay = useCallback(() => setQuickPayPreset(null), []);
  const celebrate = useCallback((msg: string) => setCelebrationMsg(msg), []);

  const queueOfflineEntry = useCallback((title: string, amount: number) => {
    setOfflineEntries((prev) => [
      ...prev,
      { id: `off_${Date.now()}`, title, amount, createdAt: new Date().toISOString() },
    ]);
  }, []);

  const clearOfflineQueue = useCallback(() => setOfflineEntries([]), []);

  return (
    <CurbExtrasContext.Provider
      value={{
        filters,
        setFilters,
        clearFilters,
        discreetMode,
        tabBlurred,
        toggleDiscreetMode,
        undoItem,
        pushUndo,
        runUndo,
        clearUndo,
        quickPayPreset,
        openQuickPay,
        closeQuickPay,
        celebrationMsg,
        celebrate,
        offlineEntries,
        queueOfflineEntry,
        clearOfflineQueue,
        lastDeletedTx,
        setLastDeletedTx,
      }}
    >
      {children}
    </CurbExtrasContext.Provider>
  );
};

export function useCurbExtras() {
  const ctx = useContext(CurbExtrasContext);
  if (!ctx) throw new Error('useCurbExtras must be used inside CurbExtrasProvider');
  return ctx;
}
