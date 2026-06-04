/**
 * Models for the User & Tenant Management section.
 *
 * These intentionally mirror the JSON shapes returned by the existing
 * /admin-api tenant + user endpoints (TenantSummary, TenantDetail, Tenant360,
 * UserSummary) plus the new endpoints added for this section:
 *   - PATCH  /admin-api/users/{id}/role
 *   - POST   /admin-api/users/{id}/force-logout
 *   - DELETE /admin-api/users/{id}
 *   - GET    /admin-api/tenants/{id}/usage
 *
 * Fields with no real data source are typed `| null` and the UI badges them "N/A".
 */

export type UtmTenantStatus = 'ACTIVE' | 'SUSPENDED' | 'PENDING' | 'DELETED';
export type UtmPlan = 'STARTER' | 'GROWTH' | 'PRO' | 'ENTERPRISE' | string;
export type UtmActivityLevel = 'normal' | 'suspicious' | 'blocked';
/** Subscription lifecycle (mirrors backend Subscription.SubscriptionStatus). */
export type UtmSubStatus = 'TRIAL' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | string;

/** Real KOS user roles (matches backend domain enum UserRole — ordinal, 6 values). */
export type KosUserRole =
  | 'OWNER'
  | 'CHEF'
  | 'WAITER'
  | 'MANAGER'
  | 'BILLING_ASSISTANT'
  | 'CASHIER';

/** Row in the tenants table. Maps to the list endpoint's TenantSummary. */
export interface UtmTenant {
  id: number;
  /** auth_user.staffId of the tenant OWNER — target for user-level actions
   *  (role/reset/force-logout/delete). Null when the tenant has no owner user. */
  ownerUserId: number | null;
  name: string;
  email: string | null;
  phone: string | null;
  restaurantId: number | null;
  restaurantName: string | null;
  plan: UtmPlan | null;
  /** Subscription lifecycle of the tenant's active/trial plan — drives the Trial/Active badge. */
  subscriptionStatus: UtmSubStatus | null;
  status: UtmTenantStatus;
  role: KosUserRole | null;
  joinDate: string | null;
  lastActive: string | null;
  activityLevel: UtmActivityLevel;
  suspiciousFlags: number;
}

/** Per-tenant usage stats — GET /admin-api/tenants/{id}/usage.
 *  ordersThisMonth + activeStaff are REAL (derived from Order/AuthUser).
 *  storageUsedMb / storageMaxMb / apiCallsToday have NO real source -> null -> "N/A".
 */
export interface UtmUsage {
  tenantId: number;
  ordersThisMonth: number | null;
  totalRevenue: number | null;
  activeStaff: number | null;
  maxStaff: number | null;
  loginCount30d: number | null;
  storageUsedMb: number | null; // N/A — no source
  storageMaxMb: number | null; // N/A — no source
  apiCallsToday: number | null; // N/A — no source
}

export interface UtmSubscriptionInfo {
  plan: UtmPlan | null;
  status: string | null;
  billingCycle: string | null;
  startDate: string | null;
  nextRenewal: string | null;
  amount: string | null;
}

/** Full detail for the side panel. Maps to TenantDetail/Tenant360 shape. */
export interface UtmTenantDetail extends UtmTenant {
  subscription: UtmSubscriptionInfo | null;
  usage: UtmUsage | null;
  activity: UtmActivityEntry[];
}

export interface UtmActivityEntry {
  id: number | string;
  timestamp: string;
  action: string;
  ip: string | null;
  device: string | null;
  status: 'success' | 'failed' | 'blocked' | string;
}

/** Aggregated summary cards across all tenants. */
export interface UtmSummary {
  totalTenants: number;
  activeUsers: number;
  suspended: number;
  suspiciousFlags: number | null; // null -> widget hidden if no real source
  premiumPlans: number;
  trialAccounts: number;
}

export interface ChangeRoleRequest {
  role: KosUserRole;
  reason?: string;
}

export interface ForceLogoutResponse {
  ok: boolean;
  method: string; // e.g. "token-invalidation-timestamp" | "admin_session_revocation"
  message: string;
}
