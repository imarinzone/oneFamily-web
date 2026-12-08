import { Link } from "react-router-dom";
import { accountSectionType } from "@/domain/accounts";
import type { FinancialAccount } from "@/domain/models";
import { formatCurrency } from "@/domain/money";
import { Icon } from "@/ui/components/Icon";

const SECTION_ICONS: Record<string, string> = {
  WALLET: "account_balance_wallet",
  BANK: "account_balance",
  DEBIT_CARD: "credit_card",
  CREDIT_CARD: "credit_card",
};

interface AccountsStripProps {
  accounts: FinancialAccount[];
  currencySymbol: string;
}

export function AccountsStrip({ accounts, currencySymbol }: AccountsStripProps) {
  if (accounts.length === 0) return null;
  return (
    <div className="scrollbar-none -mx-4 flex gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
      {accounts.map((account) => (
        <Link
          key={account.id}
          to={`/accounts/${account.id}`}
          className="flex min-w-44 shrink-0 items-center gap-3 rounded-2xl border border-outline-variant/40 bg-surface-low p-3 transition-colors hover:bg-surface-container"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
            <Icon name={SECTION_ICONS[accountSectionType(account)] ?? "account_balance"} size={20} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold text-on-surface-variant">
              {account.name}
            </span>
            <span className="block font-mono text-sm font-bold">
              {formatCurrency(account.balance, currencySymbol)}
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}
