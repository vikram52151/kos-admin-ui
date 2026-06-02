// Security & Compliance models (mirror backend DTOs in com.kos.adminapi.security)

export interface SecurityStatCard {
  label: string;
  value: string;            // "N/A" when available=false — never a fabricated number
  icon: string;
  status: 'good' | 'warning' | 'critical' | 'muted';
  available: boolean;
  source: string;           // honest provenance of the value
}

export interface SecurityOverview {
  stats: SecurityStatCard[];
}

export interface IpRule {
  id: number;
  ip: string;
  label: string | null;
  type: 'whitelist' | 'blacklist';
  active: boolean;
  addedAt: string;
}

export interface CreateIpRuleRequest {
  ip: string;
  label: string;
  type: 'whitelist' | 'blacklist';
}

export interface ApiKey {
  id: number;
  name: string;
  prefix: string;
  scopes: string[];
  active: boolean;
  createdAt: string;
  lastUsedAt: string | null;
}

export interface CreateApiKeyRequest {
  name: string;
  scopes: string[];
}

// create response — rawKey is returned ONCE and never stored server-side
export interface CreatedApiKey {
  key: ApiKey;
  rawKey: string;
}

export interface GdprRequest {
  id: number;
  tenant: string;
  type: 'export' | 'delete';
  status: 'pending' | 'approved' | 'rejected' | 'completed';
  requestedAt: string;
}

export interface EncryptionFact {
  label: string;
  value: string;
  status: 'good' | 'warning' | 'critical';
  detail: string;
}

// Sessions tab — real admin login activity derived from audit LOGIN events
export interface LoginActivity {
  id: number;
  actor: string;
  ip: string | null;
  at: string;
}

export interface LoginActivityResult {
  items: LoginActivity[];
  available: boolean;
}
