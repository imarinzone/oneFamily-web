import { createBrowserRouter } from "react-router-dom";
import { Shell } from "@/app/Shell";
import { AccountDetailPage } from "@/ui/pages/AccountDetailPage";
import { AccountsPage } from "@/ui/pages/AccountsPage";
import { AllTransactionsPage } from "@/ui/pages/AllTransactionsPage";
import { AuthPage } from "@/ui/pages/AuthPage";
import { HomePage } from "@/ui/pages/HomePage";
import { NotFoundPage } from "@/ui/pages/NotFoundPage";
import { OnboardingPage } from "@/ui/pages/OnboardingPage";
import { SelfHostPage } from "@/ui/pages/SelfHostPage";
import { SettingsCategoryPage } from "@/ui/pages/SettingsCategoryPage";
import { SettingsPage } from "@/ui/pages/SettingsPage";
import { TransactionsPage } from "@/ui/pages/TransactionsPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <Shell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: "transactions", element: <TransactionsPage /> },
      { path: "transactions/all", element: <AllTransactionsPage /> },
      { path: "accounts", element: <AccountsPage /> },
      { path: "accounts/:accountId", element: <AccountDetailPage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "settings/:category", element: <SettingsCategoryPage /> },
    ],
  },
  { path: "/auth", element: <AuthPage /> },
  { path: "/onboarding", element: <OnboardingPage /> },
  { path: "/self-host", element: <SelfHostPage /> },
  { path: "*", element: <NotFoundPage /> },
]);
