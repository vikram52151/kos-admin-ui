export interface AppSetting {
  key: string;
  value: string;
  category: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  enabled: boolean;
  isDefault: boolean;
}

export interface TaxRule {
  id: number;
  name: string;
  rate: number;
  region: string;
  appliesTo: string | null;
  active: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface TaxRuleUpsert {
  name: string;
  rate: number;
  region: string;
  appliesTo: string | null;
  active: boolean;
}

/** A simple map of setting key -> value used for bulk upsert. */
export type SettingsMap = Record<string, string>;
