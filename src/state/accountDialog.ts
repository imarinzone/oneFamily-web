import { create } from "zustand";
import type { FinancialAccount } from "@/domain/models";

interface AccountDialogState {
  isOpen: boolean;
  editing: FinancialAccount | null;
  openNew: () => void;
  openEdit: (account: FinancialAccount) => void;
  close: () => void;
}

export const useAccountDialogStore = create<AccountDialogState>()((set) => ({
  isOpen: false,
  editing: null,
  openNew: () => set({ isOpen: true, editing: null }),
  openEdit: (account) => set({ isOpen: true, editing: account }),
  close: () => set({ isOpen: false, editing: null }),
}));
