import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { adminApi } from './api-base';
import { Page } from '../models/page';
import {
  UtmTenant,
  UtmTenantDetail,
  UtmUsage,
  UtmSummary,
  ChangeRoleRequest,
  ForceLogoutResponse,
  KosUserRole,
} from '../models/user-tenant-management';

/**
 * Service for the User & Tenant Management section.
 *
 * Reuses the existing tenant/user admin endpoints for list/detail/suspend/
 * reactivate/reset-password, and the NEW endpoints added for this section
 * (role change, force-logout, soft-delete, per-tenant usage).
 *
 * The backend tenant list returns a Page<TenantSummary>; we normalise it to
 * the UtmTenant shape used by the page so the template stays decoupled from
 * minor backend field drift.
 */
@Injectable({ providedIn: 'root' })
export class UserTenantManagementService {
  private readonly http = inject(HttpClient);

  /** List + search + status/plan filter. Backed by GET /admin-api/tenants. */
  list(opts: {
    search?: string;
    status?: string;
    plan?: string;
    subscriptionStatus?: string;
    page?: number;
    size?: number;
  } = {}): Observable<Page<UtmTenant>> {
    let params = new HttpParams();
    if (opts.search) params = params.set('search', opts.search);
    if (opts.status && opts.status !== 'ALL') params = params.set('status', opts.status);
    if (opts.plan && opts.plan !== 'ALL') params = params.set('plan', opts.plan);
    if (opts.subscriptionStatus && opts.subscriptionStatus !== 'ALL') {
      params = params.set('subscriptionStatus', opts.subscriptionStatus);
    }
    params = params.set('page', String(opts.page ?? 0));
    params = params.set('size', String(opts.size ?? 50));

    return this.http
      .get<Page<any>>(adminApi('/tenants'), { params })
      .pipe(map((p) => ({ ...p, content: (p.content ?? []).map(normaliseTenant) })));
  }

  /** Aggregated summary cards. */
  summary(): Observable<UtmSummary> {
    return this.http.get<UtmSummary>(adminApi('/tenants/utm-summary'));
  }

  /** Full tenant detail for the side panel (overview/subscription/activity). */
  detail(id: number): Observable<UtmTenantDetail> {
    return this.http
      .get<any>(adminApi(`/tenants/${id}/360`))
      .pipe(map((d) => normaliseDetail(id, d)));
  }

  /** Real usage stats: ordersThisMonth + activeStaff are real; storage/api are null. */
  usage(id: number): Observable<UtmUsage> {
    return this.http.get<UtmUsage>(adminApi(`/tenants/${id}/usage`));
  }

  // ── Existing actions (already implemented on backend) ────────────────
  // NOTE: tenant suspend/reactivate are PATCH and require SUPER_ADMIN server-side.

  suspend(id: number, reason: string): Observable<void> {
    return this.http.patch<void>(adminApi(`/tenants/${id}/suspend`), {
      reason: reason?.trim() ? reason : 'Suspended via User & Tenant Management',
    });
  }

  reactivate(id: number, _reason?: string): Observable<void> {
    return this.http.patch<void>(adminApi(`/tenants/${id}/reactivate`), {});
  }

  /** PATCH /users/{id}/reset-password — returns a generated temporary password. */
  resetPassword(userId: number): Observable<{ temporaryPassword?: string }> {
    return this.http.patch<{ temporaryPassword?: string }>(
      adminApi(`/users/${userId}/reset-password`),
      {},
    );
  }

  // ── New actions (built for this section) ─────────────────────────────

  changeRole(userId: number, body: ChangeRoleRequest): Observable<UtmTenant> {
    return this.http
      .patch<any>(adminApi(`/users/${userId}/role`), body)
      .pipe(map(normaliseTenant));
  }

  forceLogout(userId: number, reason?: string): Observable<ForceLogoutResponse> {
    return this.http.post<ForceLogoutResponse>(adminApi(`/users/${userId}/force-logout`), {
      reason: reason ?? '',
    });
  }

  /** Soft-delete: backend sets a disabled/status flag, never hard-deletes KOS rows. */
  softDelete(userId: number, reason?: string): Observable<void> {
    return this.http.request<void>('delete', adminApi(`/users/${userId}`), {
      body: { reason: reason ?? '' },
    });
  }
}

// ── Normalisers ───────────────────────────────────────────────────────

function deriveActivity(t: any): { level: 'normal' | 'suspicious' | 'blocked'; flags: number } {
  // Prefer real backend signals if present; otherwise default to normal/0 (no fabrication).
  const flags = Number(t?.suspiciousFlags ?? 0) || 0;
  const status = String(t?.status ?? '').toUpperCase();
  if (status === 'SUSPENDED' || status === 'DELETED') return { level: 'blocked', flags };
  if (flags > 0) return { level: 'suspicious', flags };
  return { level: 'normal', flags };
}

/**
 * Maps the backend TenantSummary
 * ({ id, name, ownerEmail, plan, planStatus, status, suspendedAt }) — the
 * tenant id IS the kos restaurent id, and the "name" is the restaurant name.
 */
function normaliseTenant(t: any): UtmTenant {
  const act = deriveActivity(t);
  const id = Number(t?.id ?? t?.tenantId ?? t?.restaurantId);
  const ownerUserId = t?.ownerUserId != null ? Number(t.ownerUserId) : null;
  return {
    id,
    ownerUserId,
    name: t?.ownerName ?? t?.name ?? '—',
    email: t?.ownerEmail ?? t?.email ?? null,
    phone: t?.ownerMobile ?? t?.mobile ?? null,
    restaurantId: id,
    restaurantName: t?.name ?? t?.restaurantName ?? null,
    plan: t?.plan ?? null,
    subscriptionStatus: t?.subscriptionStatus ?? t?.planStatus ?? null,
    status: normaliseStatus(t?.status),
    role: (t?.role ?? null) as KosUserRole | null,
    joinDate: t?.planStartDate ?? t?.joinDate ?? null,
    // Prefer the real last-activity (newest order); fall back to suspendedAt only if absent.
    lastActive: t?.lastActive ?? t?.suspendedAt ?? null,
    activityLevel: act.level,
    suspiciousFlags: act.flags,
  };
}

function normaliseStatus(s: any): UtmTenant['status'] {
  const v = String(s ?? '').toUpperCase();
  if (v === 'ACTIVE' || v === 'SUSPENDED' || v === 'PENDING' || v === 'DELETED') return v;
  return 'ACTIVE';
}

/**
 * Maps the backend Tenant360 shape: { tenant: TenantDetail, stats, users }.
 * TenantDetail carries the owner contact + plan fields. There is no per-user
 * activity-log source in kos, so `activity` is left empty (the UI shows an
 * honest "No activity records available" rather than fabricating entries).
 */
function normaliseDetail(id: number, d: any): UtmTenantDetail {
  const t = d?.tenant ?? d;
  const base = normaliseTenant({ ...t, id });
  const hasPlan = t?.plan != null;
  return {
    ...base,
    subscription: hasPlan
      ? {
          plan: t.plan ?? null,
          status: t.planStatus ?? null,
          billingCycle: null, // no billing-cycle field on TenantDetail
          startDate: t.planStartDate ?? null,
          nextRenewal: t.planExpiryDate ?? null,
          amount: null, // amount not exposed on TenantDetail
        }
      : null,
    usage: null, // usage is fetched separately via usage(id)
    activity: [], // no per-user activity-log source in kos
  };
}
