import { useState } from "react";
import { useCategoryOptions } from "@/state/categories";
import {
  createLearnedRule,
  deleteLearnedRule,
  saveLearnedRule,
} from "@/data/local/localRepository";
import { useLearnedRules } from "@/state/learnedRules";
import { Card } from "@/ui/components/Card";
import { Icon } from "@/ui/components/Icon";
import { Switch } from "@/ui/components/Switch";
import { cn } from "@/ui/cn";

const inputClass =
  "w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-2.5 text-sm focus:border-primary focus:outline-none";

const FILTERS = ["All", "Auto-categorize", "Excluded", "Disabled"] as const;
type RuleFilter = (typeof FILTERS)[number];

function filterRules(
  rules: ReturnType<typeof useLearnedRules>["rules"],
  filter: RuleFilter,
) {
  switch (filter) {
    case "Auto-categorize":
      return rules.filter((rule) => rule.learnedCategory.trim().length > 0);
    case "Excluded":
      return rules.filter((rule) => rule.autoExclude);
    case "Disabled":
      return rules.filter((rule) => !rule.isEnabled);
    default:
      return rules;
  }
}

export function LearnedRulesSettings() {
  const categoryOptions = useCategoryOptions();
  const { userId, rules } = useLearnedRules();
  const [filter, setFilter] = useState<RuleFilter>("All");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState("");
  const [editExclude, setEditExclude] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newMerchant, setNewMerchant] = useState("");
  const [newCategory, setNewCategory] = useState("Groceries");
  const [newExclude, setNewExclude] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const visibleRules = filterRules(rules, filter);

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function startEditing(ruleId: string, category: string, exclude: boolean) {
    setEditingId(ruleId);
    setEditCategory(category);
    setEditExclude(exclude);
    setConfirmDeleteId(null);
  }

  function handleAdd() {
    if (!userId) return;
    const merchant = newMerchant.trim();
    if (!merchant) {
      setError("Enter a merchant name.");
      return;
    }
    void run(async () => {
      await saveLearnedRule(
        createLearnedRule(userId, {
          merchantKey: merchant.toLowerCase(),
          matchTokens: [merchant.toLowerCase()],
          displayName: merchant,
          learnedCategory: newCategory.trim(),
          autoExclude: newExclude,
          isUserCreated: true,
        }),
      );
      setNewMerchant("");
    });
  }

  if (!userId) {
    return (
      <Card className="space-y-3 p-6">
        <div className="flex items-center gap-3">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
            <Icon name="auto_awesome" size={24} />
          </span>
          <div>
            <h2 className="font-display text-base font-bold">Sign in to manage rules</h2>
            <p className="text-sm text-on-surface-variant">
              Learned rules are stored per account on this device.
            </p>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {FILTERS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={filter === option}
            onClick={() => setFilter(option)}
            className={cn(
              "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors",
              filter === option
                ? "bg-primary text-on-primary"
                : "border border-outline-variant/50 bg-surface-low text-on-surface-variant hover:bg-surface-high",
            )}
          >
            {option}
          </button>
        ))}
      </div>

      {visibleRules.length === 0 ? (
        <Card className="p-6 text-center text-sm text-on-surface-variant">
          No rules in this filter yet.
        </Card>
      ) : (
        <ul className="space-y-2">
          {visibleRules.map((rule) => (
            <li key={rule.id}>
              <Card className="space-y-3 p-4">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
                    <Icon name="auto_awesome" size={20} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold">
                      {rule.displayName || rule.merchantKey}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      {rule.learnedCategory ? (
                        <span className="rounded-full bg-tertiary-container px-1.5 py-0.5 font-bold text-on-tertiary-container">
                          {rule.learnedCategory}
                        </span>
                      ) : null}
                      {rule.autoExclude ? (
                        <span className="rounded-full bg-error-container px-1.5 py-0.5 font-bold text-on-error-container">
                          Auto-exclude
                        </span>
                      ) : null}
                      <span className="text-on-surface-variant">
                        hit {rule.hitCount}× · {rule.isUserCreated ? "manual" : "learned"}
                      </span>
                    </div>
                  </div>
                  <Switch
                    label={`Enable rule for ${rule.displayName || rule.merchantKey}`}
                    checked={rule.isEnabled}
                    onChange={(enabled) =>
                      void run(() => saveLearnedRule({ ...rule, isEnabled: enabled }))
                    }
                  />
                </div>

                {editingId === rule.id ? (
                  <div className="space-y-2 border-t border-outline-variant/40 pt-3">
                    <input
                      className={inputClass}
                      list="rule-category-options"
                      value={editCategory}
                      onChange={(event) => setEditCategory(event.target.value)}
                      placeholder="Category"
                      aria-label="Rule category"
                    />
                    <div className="flex items-center justify-between rounded-2xl bg-surface-container px-4 py-2.5">
                      <span className="text-sm font-semibold">Auto-exclude from expenses</span>
                      <Switch
                        label="Auto-exclude from expenses"
                        checked={editExclude}
                        onChange={setEditExclude}
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            await saveLearnedRule({
                              ...rule,
                              learnedCategory: editCategory.trim(),
                              autoExclude: editExclude,
                              explicitExcludeOverride: true,
                            });
                            setEditingId(null);
                          })
                        }
                        className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50"
                      >
                        Save rule
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="rounded-full bg-surface-high px-4 py-2 text-sm font-bold text-on-surface-variant"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2 border-t border-outline-variant/40 pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        startEditing(rule.id, rule.learnedCategory, rule.autoExclude)
                      }
                      className="flex items-center gap-1 rounded-full bg-surface-high px-3.5 py-1.5 text-xs font-bold text-on-surface-variant hover:text-on-surface"
                    >
                      <Icon name="edit" size={15} />
                      Edit
                    </button>
                    {confirmDeleteId === rule.id ? (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void run(async () => {
                            await deleteLearnedRule(userId, rule.id);
                            setConfirmDeleteId(null);
                          })
                        }
                        className="rounded-full bg-error px-3.5 py-1.5 text-xs font-bold text-on-error disabled:opacity-50"
                      >
                        Confirm delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rule.id)}
                        className="flex items-center gap-1 rounded-full bg-error-container px-3.5 py-1.5 text-xs font-bold text-on-error-container"
                      >
                        <Icon name="delete" size={15} />
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Card className="space-y-3 p-4">
        <h2 className="font-display text-base font-bold">Add a rule</h2>
        <input
          className={inputClass}
          value={newMerchant}
          onChange={(event) => setNewMerchant(event.target.value)}
          placeholder="Merchant name (e.g. Swiggy)"
          aria-label="New rule merchant"
        />
        <div className="grid gap-2 sm:grid-cols-2">
          <input
            className={inputClass}
            list="rule-category-options"
            value={newCategory}
            onChange={(event) => setNewCategory(event.target.value)}
            placeholder="Category"
            aria-label="New rule category"
          />
          <div className="flex items-center justify-between rounded-2xl bg-surface-container px-4 py-2">
            <span className="text-sm font-semibold">Auto-exclude</span>
            <Switch label="Auto-exclude new rule" checked={newExclude} onChange={setNewExclude} />
          </div>
        </div>
        <datalist id="rule-category-options">
          {categoryOptions.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
        <button
          type="button"
          disabled={busy}
          onClick={handleAdd}
          className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50"
        >
          Add rule
        </button>
      </Card>

      {error ? (
        <p
          role="alert"
          className="rounded-2xl bg-error-container px-4 py-2.5 text-sm font-medium text-on-error-container"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
