/** Learned merchant rules and the deterministic auto-learning engine settings. */

export interface LearnedMerchantRule {
  id: string;
  merchantKey: string;
  matchTokens: string[];
  displayName: string;
  sampleTitle: string;
  learnedCategory: string;
  autoExclude: boolean;
  explicitExcludeOverride: boolean;
  isEnabled: boolean;
  isUserCreated: boolean;
  hitCount: number;
  updatedAtMillis: number;
}

export interface AutoLearningSettings {
  autoCategorizeEnabled: boolean;
  autoExcludeMerchantsEnabled: boolean;
  autoExcludeSelfTransfersEnabled: boolean;
  autoExcludeCardBillsEnabled: boolean;
  autoExcludeWalletTopUpsEnabled: boolean;
  refundSuggestionsEnabled: boolean;
  customExcludeKeywords: string[];
  dismissedRefundTransactionIds: string[];
}

export const DEFAULT_AUTO_LEARNING_SETTINGS: AutoLearningSettings = {
  autoCategorizeEnabled: true,
  autoExcludeMerchantsEnabled: true,
  autoExcludeSelfTransfersEnabled: true,
  autoExcludeCardBillsEnabled: true,
  autoExcludeWalletTopUpsEnabled: true,
  refundSuggestionsEnabled: true,
  customExcludeKeywords: [],
  dismissedRefundTransactionIds: [],
};
