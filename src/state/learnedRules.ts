import { useLiveQuery } from "dexie-react-hooks";
import { db, type LocalLearnedRuleRecord } from "@/data/db";
import { useSessionStore } from "@/state/session";

/** Learned merchant rules are device-local (like Android's SharedPreferences). */
export function useLearnedRules(): {
  userId: string | null;
  rules: LocalLearnedRuleRecord[];
} {
  const userId = useSessionStore(
    (state) => state.cloudUser?.uid ?? state.localUser?.id ?? null,
  );
  const rules = useLiveQuery(
    async (): Promise<LocalLearnedRuleRecord[]> =>
      userId ? db.learnedRules.where("localUserId").equals(userId).toArray() : [],
    [userId],
    [],
  );
  return { userId, rules };
}
