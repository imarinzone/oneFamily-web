import { create } from "zustand";
import type { ExpenseTransaction } from "@/domain/models";

interface QuickCategoryState {
  transaction: ExpenseTransaction | null;
  open: (transaction: ExpenseTransaction) => void;
  close: () => void;
}

export const useQuickCategoryStore = create<QuickCategoryState>()((set) => ({
  transaction: null,
  open: (transaction) => set({ transaction }),
  close: () => set({ transaction: null }),
}));
