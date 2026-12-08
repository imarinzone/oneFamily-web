import { Link } from "react-router-dom";
import { SETTINGS_CATEGORIES } from "@/ui/settings/settingsCategories";
import { Icon } from "@/ui/components/Icon";
import { PageHeader } from "@/ui/components/PageHeader";

export function SettingsPage() {
  return (
    <div>
      <PageHeader
        title="Settings"
        subtitle="Theme, family sharing, notifications, data, and advanced options."
      />
      <div className="overflow-hidden rounded-3xl border border-outline-variant/40">
        {SETTINGS_CATEGORIES.map((category, index) => (
          <Link
            key={category.key}
            to={`/settings/${category.key}`}
            className={
              "flex items-center gap-4 bg-surface-low px-4 py-4 transition-colors hover:bg-surface-container " +
              (index > 0 ? "border-t border-outline-variant/30" : "")
            }
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container">
              <Icon name={category.icon} size={22} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{category.title}</span>
              <span className="block truncate text-sm text-on-surface-variant">
                {category.subtitle}
              </span>
            </span>
            <Icon name="chevron_right" className="text-on-surface-variant/60" />
          </Link>
        ))}
      </div>
    </div>
  );
}
