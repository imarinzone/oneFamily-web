import { Link, useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "@/ui/components/PageHeader";
import { Icon } from "@/ui/components/Icon";
import { findSettingsCategory } from "@/ui/settings/settingsCategories";
import { AccountSettings } from "@/ui/settings/AccountSettings";
import { AdvancedSettings } from "@/ui/settings/AdvancedSettings";
import { AppearanceSettings } from "@/ui/settings/AppearanceSettings";
import { CurrencyDataSettings } from "@/ui/settings/CurrencyDataSettings";
import { FamilySettings } from "@/ui/settings/FamilySettings";
import { LearnedRulesSettings } from "@/ui/settings/LearnedRulesSettings";
import { NotificationsSettings } from "@/ui/settings/NotificationsSettings";
import { SmsSyncSettings } from "@/ui/settings/SmsSyncSettings";

function SettingsContent({ categoryKey }: { categoryKey: string }) {
  const navigate = useNavigate();
  switch (categoryKey) {
    case "account":
      return (
        <AccountSettings
          onSignOut={() => {
            void navigate("/auth");
          }}
        />
      );
    case "appearance":
      return <AppearanceSettings />;
    case "family":
      return <FamilySettings />;
    case "notifications":
      return <NotificationsSettings />;
    case "sms-sync":
      return <SmsSyncSettings />;
    case "learned-rules":
      return <LearnedRulesSettings />;
    case "currency-data":
      return <CurrencyDataSettings />;
    case "advanced":
      return <AdvancedSettings />;
    default:
      return null;
  }
}

export function SettingsCategoryPage() {
  const { category: categoryKey } = useParams();
  const category = findSettingsCategory(categoryKey);

  if (!category) {
    return (
      <div>
        <PageHeader title="Unknown setting" subtitle="That settings page does not exist." />
        <Link to="/settings" className="text-sm font-semibold text-primary hover:underline">
          Back to settings
        </Link>
      </div>
    );
  }

  return (
    <div>
      <Link
        to="/settings"
        className="mt-6 mb-2 inline-flex items-center gap-1 text-sm font-semibold text-on-surface-variant hover:text-on-surface"
      >
        <Icon name="arrow_back" size={18} />
        Settings
      </Link>
      <PageHeader title={category.title} subtitle={category.subtitle} />
      <SettingsContent categoryKey={category.key} />
    </div>
  );
}
