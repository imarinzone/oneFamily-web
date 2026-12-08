import type { KeyboardEvent } from "react";
import { parseSpaceSeparatedTags } from "@/domain/tags";
import { Icon } from "@/ui/components/Icon";

interface SpaceSeparatedTagButtonsFieldProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  draft: string;
  onDraftChange: (draft: string) => void;
  maxTags?: number;
}

/**
 * Tag chips plus a space-separated draft input, mirroring Android's
 * `SpaceSeparatedTagButtonsField`.
 */
export function SpaceSeparatedTagButtonsField({
  tags,
  onChange,
  draft,
  onDraftChange,
  maxTags = 10,
}: SpaceSeparatedTagButtonsFieldProps) {
  function commitDraft() {
    if (!draft.trim()) return;
    onChange(parseSpaceSeparatedTags([...tags, draft].join(" "), maxTags));
    onDraftChange("");
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === " " || event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      commitDraft();
    } else if (event.key === "Backspace" && !draft && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  }

  return (
    <div className="space-y-2">
      {tags.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 rounded-full bg-secondary-container px-2.5 py-1 text-xs font-bold text-on-secondary-container"
            >
              #{tag}
              <button
                type="button"
                aria-label={`Remove tag ${tag}`}
                onClick={() => onChange(tags.filter((row) => row !== tag))}
                className="flex size-4 items-center justify-center rounded-full hover:bg-black/10"
              >
                <Icon name="close" size={11} />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="family monthly"
          aria-label="Add tag"
          maxLength={40}
          className="w-full rounded-2xl border border-outline-variant/60 bg-surface-container px-4 py-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
        />
        <button
          type="button"
          onClick={commitDraft}
          disabled={!draft.trim() || tags.length >= maxTags}
          className="shrink-0 rounded-2xl bg-secondary-container px-4 text-sm font-bold text-on-secondary-container disabled:opacity-50"
        >
          Add
        </button>
      </div>
    </div>
  );
}
