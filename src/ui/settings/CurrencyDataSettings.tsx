import { useMemo, useState } from "react";
import { saveLearnedRule } from "@/data/local/localRepository";
import { buildBackup, parseBackup, type OneFamilyBackup } from "@/domain/backup";
import {
  buildTransactionsCsv,
  parseTransactionsCsv,
  suggestCsvFileName,
  type CsvImportResult,
} from "@/domain/csv";
import { FAMILY_CURRENCY_OPTIONS, formatCurrency } from "@/domain/money";
import {
  DATE_RANGE_PRESET_ORDER,
  currentYearMonth,
  filterTransactionsByPreset,
  formatDateRangePresetLabel,
  type DateRangePreset,
} from "@/domain/periods";
import { useCurrencyActions, useLedger, useTransactionActions } from "@/state/ledger";
import { useLearnedRules } from "@/state/learnedRules";
import { usePreferencesStore } from "@/state/preferences";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { downloadTextFile } from "@/ui/download";
import { cn } from "@/ui/cn";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-2.5 text-sm focus:border-primary focus:outline-none";

const EXPORT_PRESETS = DATE_RANGE_PRESET_ORDER.filter((preset) => preset !== "CUSTOM");

function CurrencyCard({
  current,
  onSave,
  onSaved,
}: {
  current: string;
  onSave: (symbol: string) => Promise<void>;
  onSaved: () => void;
}) {
  const [currency, setCurrency] = useState(current);
  const [busy, setBusy] = useState(false);

  return (
    <Card className="space-y-3 p-5">
      <div>
        <h2 className="font-display text-base font-bold">Currency</h2>
        <p className="text-sm text-on-surface-variant">
          Used for every amount in the ledger and exports.
        </p>
      </div>
      <div className="flex gap-2">
        <select
          className={inputClass}
          value={currency}
          onChange={(event) => setCurrency(event.target.value)}
          aria-label="Preferred currency"
        >
          {FAMILY_CURRENCY_OPTIONS.map((option) => (
            <option key={option.code} value={option.symbol}>
              {option.displayName}
            </option>
          ))}
        </select>
        <button
          type="button"
          disabled={busy || currency === current}
          onClick={() => {
            setBusy(true);
            void onSave(currency)
              .then(onSaved)
              .finally(() => setBusy(false));
          }}
          className="shrink-0 rounded-2xl bg-primary px-4 text-sm font-bold text-on-primary disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save"}
        </button>
      </div>
    </Card>
  );
}

export function CurrencyDataSettings() {
  const ledger = useLedger();
  const actions = useTransactionActions();
  const updateCurrency = useCurrencyActions();
  const { userId, rules } = useLearnedRules();

  const wallpaper = usePreferencesStore((state) => state.wallpaper);
  const notifications = usePreferencesStore((state) => state.notifications);
  const expertModeEnabled = usePreferencesStore((state) => state.expertModeEnabled);
  const crashReportingEnabled = usePreferencesStore((state) => state.crashReportingEnabled);
  const selfTransfersAutoExcluded = usePreferencesStore(
    (state) => state.selfTransfersAutoExcluded,
  );
  const setWallpaper = usePreferencesStore((state) => state.setWallpaper);
  const setNotifications = usePreferencesStore((state) => state.setNotifications);
  const setExpertModeEnabled = usePreferencesStore((state) => state.setExpertModeEnabled);
  const setCrashReportingEnabled = usePreferencesStore(
    (state) => state.setCrashReportingEnabled,
  );
  const setSelfTransfersAutoExcluded = usePreferencesStore(
    (state) => state.setSelfTransfersAutoExcluded,
  );

  const [exportPreset, setExportPreset] = useState<DateRangePreset>("ALL_TIME");
  const [importResult, setImportResult] = useState<
    (CsvImportResult & { fileName: string }) | null
  >(null);
  const [importShared, setImportShared] = useState(false);
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingBackup, setPendingBackup] = useState<OneFamilyBackup | null>(null);
  const [currencyMessage, setCurrencyMessage] = useState<string | null>(null);

  const exportTransactions = useMemo(
    () => filterTransactionsByPreset(ledger.transactions, exportPreset, currentYearMonth()),
    [ledger.transactions, exportPreset],
  );

  function handleExportCsv() {
    const csv = buildTransactionsCsv(exportTransactions, ledger.currencySymbol);
    downloadTextFile(
      suggestCsvFileName(formatDateRangePresetLabel(exportPreset)),
      csv,
      "text/csv",
    );
  }

  async function handleCsvFile(file: File) {
    setMessage(null);
    setError(null);
    try {
      const result = parseTransactionsCsv(await file.text());
      setImportResult({ ...result, fileName: file.name });
    } catch {
      setError("Could not read that file.");
    }
  }

  async function handleImportCsv() {
    if (!importResult || importing) return;
    setImporting(true);
    setError(null);
    let imported = 0;
    try {
      for (const row of importResult.rows) {
        await actions.save({
          type: row.type,
          title: row.title || row.category,
          amount: row.amount,
          category: row.category,
          accountName: row.accountName,
          paymentMode: row.paymentMode,
          transactionDateMillis: row.dateMillis,
          notes: row.reference ? `Imported from CSV · Ref: ${row.reference}` : "Imported from CSV",
          tags: row.tags,
          isExcludedFromExpense: false,
          isShared: importShared,
        });
        imported += 1;
      }
      setMessage(`Imported ${imported} of ${importResult.rows.length} transactions.`);
      setImportResult(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import failed.");
      setMessage(`Imported ${imported} transactions before the error.`);
    } finally {
      setImporting(false);
    }
  }

  function handleBackupExport() {
    const json = buildBackup({
      currencySymbol: ledger.currencySymbol,
      preferences: {
        wallpaper,
        notifications,
        expertModeEnabled,
        crashReportingEnabled,
        selfTransfersAutoExcluded,
      },
      learnedRules: rules.map((rule) => {
        const { localUserId: _localUserId, ...rest } = rule;
        return rest;
      }),
    });
    downloadTextFile(
      `onefamily_backup_${new Date().toISOString().slice(0, 10)}.json`,
      json,
      "application/json",
    );
  }

  async function handleBackupFile(file: File) {
    setMessage(null);
    setError(null);
    const parsed = parseBackup(await file.text());
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    setPendingBackup(parsed.backup);
  }

  async function applyBackup() {
    if (!pendingBackup) return;
    try {
      await updateCurrency(pendingBackup.currencySymbol);
      setWallpaper(pendingBackup.preferences.wallpaper);
      setNotifications(pendingBackup.preferences.notifications);
      setExpertModeEnabled(pendingBackup.preferences.expertModeEnabled);
      setCrashReportingEnabled(pendingBackup.preferences.crashReportingEnabled);
      setSelfTransfersAutoExcluded(pendingBackup.preferences.selfTransfersAutoExcluded);
      if (userId) {
        for (const rule of pendingBackup.learnedRules) {
          await saveLearnedRule({ ...rule, localUserId: userId });
        }
      }
      setPendingBackup(null);
      setMessage("Backup restored.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not restore the backup.");
    }
  }

  return (
    <div className="space-y-4">
      <CurrencyCard
        key={ledger.currencySymbol}
        current={ledger.currencySymbol}
        onSave={updateCurrency}
        onSaved={() => setCurrencyMessage("Currency updated.")}
      />
      {currencyMessage ? (
        <p className="text-xs font-semibold text-success">{currencyMessage}</p>
      ) : null}

      <Card className="space-y-3 p-5">
        <div>
          <h2 className="font-display text-base font-bold">Export transactions (CSV)</h2>
          <p className="text-sm text-on-surface-variant">
            Same column layout as the Android exporter: Date, Time, Merchant, Category, Type,
            Amount, Currency, Payment Mode, Account, Scope, Member, Reference, Tags.
          </p>
        </div>
        <select
          className={inputClass}
          value={exportPreset}
          onChange={(event) => setExportPreset(event.target.value as DateRangePreset)}
          aria-label="Export date range"
        >
          {EXPORT_PRESETS.map((preset) => (
            <option key={preset} value={preset}>
              {formatDateRangePresetLabel(preset)}
            </option>
          ))}
        </select>
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-on-surface-variant">
            {exportTransactions.length} transactions ·{" "}
            {formatCurrency(
              exportTransactions.reduce(
                (sum, tx) => sum + (tx.type === "INCOME" ? 0 : tx.amount),
                0,
              ),
              ledger.currencySymbol,
            )}{" "}
            in expenses
          </p>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary"
          >
            <Icon name="download" size={17} />
            Export
          </button>
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <div>
          <h2 className="font-display text-base font-bold">Import transactions (CSV)</h2>
          <p className="text-sm text-on-surface-variant">
            Uses the same columns. Rows without a valid date or amount are skipped.
          </p>
        </div>
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="Choose a CSV file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleCsvFile(file);
            event.target.value = "";
          }}
          className="block w-full text-sm text-on-surface-variant file:mr-3 file:rounded-full file:border-0 file:bg-primary-container file:px-4 file:py-2 file:text-sm file:font-bold file:text-on-primary-container"
        />
        {importResult ? (
          <div className="space-y-2 rounded-2xl bg-surface-container p-3 text-sm">
            <p className="font-semibold">
              {importResult.fileName}: {importResult.rows.length} valid ·{" "}
              {importResult.skipped} skipped
            </p>
            {importResult.errors.length > 0 ? (
              <ul className="list-inside list-disc text-xs text-danger">
                {importResult.errors.map((rowError) => (
                  <li key={rowError}>{rowError}</li>
                ))}
              </ul>
            ) : null}
            {ledger.household ? (
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={importShared}
                  onChange={(event) => setImportShared(event.target.checked)}
                  className="accent-primary"
                />
                Import as shared household transactions
              </label>
            ) : null}
            <button
              type="button"
              disabled={importing || importResult.rows.length === 0}
              onClick={() => void handleImportCsv()}
              className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
            >
              {importing ? "Importing…" : `Import ${importResult.rows.length} transactions`}
            </button>
          </div>
        ) : null}
      </Card>

      <Card className="space-y-3 p-5">
        <div>
          <h2 className="font-display text-base font-bold">Settings & rules backup</h2>
          <p className="text-sm text-on-surface-variant">
            Currency, appearance, notification preferences, and learned rules as JSON.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleBackupExport}
            className="flex items-center gap-1.5 rounded-full bg-primary-container px-4 py-2 text-sm font-bold text-on-primary-container"
          >
            <Icon name="download" size={17} />
            Export backup
          </button>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-full bg-surface-high px-4 py-2 text-sm font-bold text-on-surface-variant hover:text-on-surface">
            <Icon name="upload" size={17} />
            Import backup
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void handleBackupFile(file);
                event.target.value = "";
              }}
            />
          </label>
        </div>

        {pendingBackup ? (
          <div className="space-y-2 rounded-2xl bg-surface-container p-3 text-sm">
            <p className="font-semibold">Restore this backup?</p>
            <ul className="list-inside list-disc text-xs text-on-surface-variant">
              <li>Currency: {pendingBackup.currencySymbol}</li>
              <li>{pendingBackup.learnedRules.length} learned rules</li>
              <li>Appearance and notification preferences</li>
            </ul>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void applyBackup()}
                className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary"
              >
                Restore
              </button>
              <button
                type="button"
                onClick={() => setPendingBackup(null)}
                className="rounded-full bg-surface-high px-4 py-2 text-sm font-bold text-on-surface-variant"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </Card>

      {message ? (
        <p className="rounded-2xl bg-success/15 px-4 py-2.5 text-sm font-medium text-success">
          {message}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className={cn(
            "rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container",
          )}
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
