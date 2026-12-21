import React, { useRef, useState } from 'react';
import { CheckCircle2, FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import { useCurb } from '../../context/CurbContext';
import { formatINR, makeId } from '../../lib/format';
import {
  CURB_CATEGORIES,
  type CurbCategory,
  type CurbPaymentMethod,
  type CurbTransaction,
} from '../../types/curb';

interface ParsedRow {
  id: string;
  include: boolean;
  date: string;
  description: string;
  amount: number;
  type: 'expense' | 'income';
  balance?: number;
  category: CurbCategory;
  note: string;
}

type BankPreset = 'auto' | 'HDFC' | 'SBI' | 'ICICI' | 'Axis';

interface IndianCsvImportModalProps {
  isOpen: boolean;
  defaultAccountId: string;
  onClose: () => void;
}

function autoCategorizeMerchant(desc: string): { category: CurbCategory; note: string } {
  const u = desc.toUpperCase();
  if (/SWIGGY|ZOMATO|DOMINOS|BLINKIT|ZEPTO|BIGBASKET|STARBUCKS|KFC/.test(u)) {
    return { category: 'Food', note: 'Auto: Food & Dining' };
  }
  if (/TNEB|BESCOM|MSEDCL|TATA POWER|ADANI ELEC|ELECTRICITY|EB BILL/.test(u)) {
    return { category: 'Bills', note: 'Auto: Electricity' };
  }
  if (/JIO|AIRTEL|VODAFONE|VI PREPAID|BSNL|ACT FIBERNET|BROADBAND/.test(u)) {
    return { category: 'Recharge', note: 'Auto: Mobile / Broadband' };
  }
  if (/SIP|MUTUAL FUND|\bMF\b|ZERODHA|GROWW|KUVERA|PPF|NPS/.test(u)) {
    return { category: 'Misc', note: 'Auto: Investments / SIP' };
  }
  if (/AMAZON|FLIPKART|MYNTRA|AJIO|MEESHO|NYKAA|DMART/.test(u)) {
    return { category: 'Shopping', note: 'Auto: Shopping' };
  }
  if (/UBER|OLA|RAPIDO|IRCTC|INDIGO|METRO|FASTAG|PETROL|HPCL|BPCL/.test(u)) {
    return { category: 'Travel', note: 'Auto: Travel' };
  }
  if (/APOLLO|PHARMEASY|1MG|HOSPITAL|CLINIC|MEDPLUS/.test(u)) {
    return { category: 'Health', note: 'Auto: Health' };
  }
  if (/RENT|NOBROKER|CRED RENT/.test(u)) {
    return { category: 'Rent', note: 'Auto: Rent' };
  }
  if (/EMI|LOAN|BAJAJ FINSERV/.test(u)) {
    return { category: 'Loan EMI', note: 'Auto: Loan EMI' };
  }
  if (/SALARY|PAYROLL|NEFT.*SAL|IMPS.*SAL/.test(u)) {
    return { category: 'Salary', note: 'Auto: Salary Credit' };
  }
  return { category: 'Misc', note: 'Imported from CSV' };
}

function normalizeDate(raw: string, fallbackDate: string): string {
  const s = raw.trim().replace(/['"]/g, '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (dmy) {
    const d = dmy[1]!.padStart(2, '0');
    const m = dmy[2]!.padStart(2, '0');
    let y = dmy[3]!;
    if (y.length === 2) y = `20${y}`;
    return `${y}-${m}-${d}`;
  }
  return fallbackDate;
}

function splitCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

function parseAmount(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/[₹,\s"]/g, '').replace(/(CR|DR)$/i, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.abs(n) : 0;
}

function parseIndianBankCsv(text: string, fallbackDate: string): { rows: ParsedRow[]; detectedBank: BankPreset } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length < 2) return { rows: [], detectedBank: 'auto' };

  let headerIdx = -1;
  let headers: string[] = [];
  let detectedBank: BankPreset = 'auto';

  for (let i = 0; i < Math.min(12, lines.length); i++) {
    const l = lines[i]!.toLowerCase();
    if (/hdfc/.test(l)) detectedBank = 'HDFC';
    else if (/\bsbi\b|state bank/.test(l)) detectedBank = 'SBI';
    else if (/icici/.test(l)) detectedBank = 'ICICI';
    else if (/axis/.test(l)) detectedBank = 'Axis';

    if (l.includes('date') && (l.includes('narration') || l.includes('description') || l.includes('particulars') || l.includes('remarks'))) {
      headerIdx = i;
      headers = splitCsvLine(lines[i]!).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
      break;
    }
  }

  if (headerIdx === -1) {
    headerIdx = 0;
    headers = splitCsvLine(lines[0]!).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  }

  const findCol = (patterns: RegExp[]) => headers.findIndex((h) => patterns.some((p) => p.test(h)));

  const dateIdx = findCol([/txn?date/, /valuedate/, /date/]);
  const descIdx = findCol([/narration/, /description/, /particulars/, /remarks/, /title/]);
  const debitIdx = findCol([/withdrawal/, /debit/, /dramt/]);
  const creditIdx = findCol([/deposit/, /credit/, /cramt/]);
  const amtIdx = findCol([/amount/]);
  const balIdx = findCol([/closingbalance/, /balance/]);

  const rows: ParsedRow[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const cols = splitCsvLine(lines[i]!);
    if (cols.length < 3) continue;
    const rawDesc = cols[descIdx >= 0 ? descIdx : 1] || '';
    if (!rawDesc || rawDesc.length < 2) continue;

    const debitAmt = debitIdx >= 0 ? parseAmount(cols[debitIdx]) : 0;
    const creditAmt = creditIdx >= 0 ? parseAmount(cols[creditIdx]) : 0;
    const singleAmt = amtIdx >= 0 ? parseAmount(cols[amtIdx]) : 0;

    let amount = 0;
    let type: 'expense' | 'income' = 'expense';
    if (creditAmt > 0 && debitAmt === 0) {
      amount = creditAmt;
      type = 'income';
    } else if (debitAmt > 0) {
      amount = debitAmt;
      type = 'expense';
    } else if (singleAmt > 0) {
      amount = singleAmt;
      type = /cr\b|credit|salary|refund/i.test(lines[i]!) ? 'income' : 'expense';
    } else {
      continue;
    }

    const { category, note } = autoCategorizeMerchant(rawDesc);
    const balVal = balIdx >= 0 ? parseAmount(cols[balIdx]) : undefined;
    rows.push({
      id: makeId('csv'),
      include: true,
      date: normalizeDate(cols[dateIdx >= 0 ? dateIdx : 0] || '', fallbackDate),
      description: rawDesc.slice(0, 80),
      amount,
      type,
      balance: balVal && balVal > 0 ? balVal : undefined,
      category: type === 'income' && category === 'Misc' ? 'Salary' : category,
      note,
    });
  }

  return { rows: rows.slice(0, 200), detectedBank };
}

export const IndianCsvImportModal: React.FC<IndianCsvImportModalProps> = ({
  isOpen,
  defaultAccountId,
  onClose,
}) => {
  const { state, importTransactions, showToast } = useCurb();
  const fileRef = useRef<HTMLInputElement>(null);

  const [accountId, setAccountId] = useState(defaultAccountId || state.accounts[0]?.id || '');
  const [bankPreset, setBankPreset] = useState<BankPreset>('auto');
  const [dragging, setDragging] = useState(false);
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFile = (file: File) => {
    setError(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      const { rows, detectedBank } = parseIndianBankCsv(text, state.referenceDate);
      if (rows.length === 0) {
        setError('Could not detect transactions. Ensure CSV includes Date, Description/Narration, Debit, Credit, or Amount.');
        setParsedRows([]);
        return;
      }
      if (detectedBank !== 'auto') setBankPreset(detectedBank);
      setParsedRows(rows);
    };
    reader.readAsText(file);
  };

  const handleConfirmImport = () => {
    const selected = parsedRows.filter((r) => r.include && r.amount > 0);
    if (selected.length === 0) {
      setError('Select at least one row to import.');
      return;
    }
    const targetAcc = accountId || state.accounts[0]?.id || '';
    const txs: CurbTransaction[] = selected.map((r) => {
      const isUpi = /upi|gpay|phonepe|paytm|qr/i.test(r.description);
      const paymentMethod: CurbPaymentMethod = isUpi ? 'UPI/QR' : 'Bank Transfer';
      return {
        id: makeId('tx'),
        title: r.description,
        merchant: r.description.split(/[\/\-@]/)[0]?.trim() || 'Bank Import',
        amount: r.amount,
        type: r.type,
        category: r.category,
        paymentMethod,
        accountId: targetAcc,
        date: r.date,
        monthKey: r.date.slice(0, 7),
        note: `${bankPreset !== 'auto' ? `${bankPreset} · ` : ''}${r.note}`,
        isQrPayment: isUpi,
      };
    });
    importTransactions(txs);
    showToast(`Imported ${txs.length} auto-categorized bank entries.`);
    setParsedRows([]);
    setFileName('');
    onClose();
  };

  const includedCount = parsedRows.filter((r) => r.include).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Indian Bank Statement CSV Auto-Parser"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-3xl border border-[#24242C] bg-[#0F0F12] shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#24242C] px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#24242C] bg-[#1A1A20]">
              <FileSpreadsheet className="h-5 w-5 text-[#C4A5F5]" />
            </span>
            <div>
              <h3 className="text-base font-semibold text-[#F5F5F7]">
                Indian Bank CSV Auto-Parser
              </h3>
              <p className="text-xs text-[#9A9AA6]">
                Tailored for HDFC, SBI, ICICI &amp; Axis exports with merchant auto-categorization
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close CSV parser"
            className="rounded-full p-1.5 text-[#9A9AA6] hover:bg-[#1A1A20] hover:text-[#F5F5F7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs text-[#9A9AA6]">Target Bank Account</label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full rounded-xl border border-[#24242C] bg-[#1A1A20] px-3 py-2 text-xs text-[#F5F5F7] outline-none"
              >
                {state.accounts.map((a) => (
                  <option key={a.id} value={a.id} className="bg-[#0F0F12]">
                    {a.name} ({a.institution})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs text-[#9A9AA6]">Bank Export Format</label>
              <div className="flex flex-wrap gap-1.5">
                {(['auto', 'HDFC', 'SBI', 'ICICI', 'Axis'] as BankPreset[]).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBankPreset(b)}
                    className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                      bankPreset === b
                        ? 'bg-white text-[#09090B]'
                        : 'border border-[#24242C] bg-[#1A1A20] text-[#9A9AA6] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {b === 'auto' ? 'Auto Detect' : b}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Drag and Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) handleFile(f);
            }}
            onClick={() => fileRef.current?.click()}
            className={`cursor-pointer rounded-2xl border border-dashed p-6 text-center transition ${
              dragging
                ? 'border-[#C4A5F5] bg-[#C4A5F5]/10'
                : 'border-[#24242C] bg-[#1A1A20]/60 hover:border-[#C4A5F5]/50'
            }`}
          >
            <UploadCloud className="mx-auto h-7 w-7 text-[#C4A5F5]" />
            <p className="mt-2 text-sm font-medium text-[#F5F5F7]">
              {fileName ? `Loaded: ${fileName}` : 'Drop HDFC / SBI / ICICI / Axis CSV here'}
            </p>
            <p className="mt-1 text-xs text-[#9A9AA6]">
              Maps Date · Description · Debit · Credit · Balance and tags SWIGGY, ZOMATO, TNEB, BESCOM, JIO, AIRTEL &amp; SIPs
            </p>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
                e.target.value = '';
              }}
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#FB7185]/40 bg-[#FB7185]/10 px-3.5 py-2 text-xs text-[#FB7185]">
              {error}
            </div>
          )}

          {/* Editable Preview Table */}
          {parsedRows.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#9A9AA6]">
                <span>
                  Previewing <strong className="text-[#F5F5F7]">{includedCount}</strong> of {parsedRows.length} detected rows (editable before import)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const allIncluded = includedCount === parsedRows.length;
                    setParsedRows((rows) => rows.map((r) => ({ ...r, include: !allIncluded })));
                  }}
                  className="text-[#C4A5F5] hover:underline"
                >
                  {includedCount === parsedRows.length ? 'Uncheck all' : 'Check all'}
                </button>
              </div>
              <div className="max-h-72 overflow-auto rounded-2xl border border-[#24242C]">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="sticky top-0 bg-[#1A1A20] text-[#9A9AA6]">
                    <tr>
                      <th className="px-3 py-2">Use</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2">Category</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#24242C]">
                    {parsedRows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#1A1A20]/50">
                        <td className="px-3 py-2">
                          <input
                            type="checkbox"
                            checked={row.include}
                            onChange={(e) =>
                              setParsedRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id ? { ...r, include: e.target.checked } : r,
                                ),
                              )
                            }
                            className="accent-[#C4A5F5]"
                          />
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-[#9A9AA6]">
                          {row.date}
                        </td>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            value={row.description}
                            onChange={(e) =>
                              setParsedRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id ? { ...r, description: e.target.value } : r,
                                ),
                              )
                            }
                            className="w-full rounded-lg border border-transparent bg-transparent px-1.5 py-0.5 text-[#F5F5F7] focus:border-[#24242C] focus:bg-[#1A1A20] outline-none"
                          />
                        </td>
                        <td className="px-3 py-2">
                          <select
                            value={row.category}
                            onChange={(e) =>
                              setParsedRows((prev) =>
                                prev.map((r) =>
                                  r.id === row.id
                                    ? { ...r, category: e.target.value as CurbCategory }
                                    : r,
                                ),
                              )
                            }
                            className="rounded-lg border border-[#24242C] bg-[#1A1A20] px-2 py-1 text-[11px] text-[#F5F5F7] outline-none"
                          >
                            {CURB_CATEGORIES.map((c) => (
                              <option key={c} value={c} className="bg-[#0F0F12]">
                                {c}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              row.type === 'income'
                                ? 'bg-[#5EE3A1]/15 text-[#5EE3A1]'
                                : 'bg-[#F7D469]/15 text-[#F7D469]'
                            }`}
                          >
                            {row.type === 'income' ? 'Credit' : 'Debit'}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums text-[#F5F5F7]">
                          {formatINR(row.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#24242C] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#24242C] px-4 py-2 text-xs font-medium text-[#9A9AA6] hover:text-[#F5F5F7]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={includedCount === 0}
            onClick={handleConfirmImport}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#09090B] hover:opacity-90 disabled:opacity-40"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Import {includedCount} Transactions
          </button>
        </div>
      </div>
    </div>
  );
};
