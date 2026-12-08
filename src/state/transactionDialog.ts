import { create } from "zustand";
import type { ExpenseTransaction } from "@/domain/models";

interface TransactionDialogState {
  isOpen: boolean;
  editing: ExpenseTransaction | null;
  openNew: () => void;
  openEdit: (tx: ExpenseTransaction) => void;
  close: () => void;
}

export const useTransactionDialogStore = create<TransactionDialogState>()((set) => ({
  isOpen: false,
  editing: null,
  openNew: () => set({ isOpen: true, editing: null }),
  openEdit: (tx) => set({ isOpen: true, editing: tx }),
  close: () => set({ isOpen: false, editing: null }),
}));
