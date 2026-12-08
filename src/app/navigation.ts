export interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { to: "/", label: "Home", icon: "home", end: true },
  { to: "/transactions", label: "Transactions", icon: "receipt_long" },
  { to: "/accounts", label: "Accounts", icon: "account_balance" },
  { to: "/settings", label: "Settings", icon: "settings" },
];
