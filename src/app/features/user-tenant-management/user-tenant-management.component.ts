import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe, NgClass, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { UserTenantManagementService } from '../../core/services/user-tenant-management.service';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import {
  KosUserRole,
  UtmSummary,
  UtmTenant,
  UtmTenantDetail,
  UtmUsage,
} from '../../core/models/user-tenant-management';

type ModalKind = 'role' | 'reset' | 'impersonate' | 'suspend' | 'delete' | 'forceLogout' | null;
type DetailTab = 'overview' | 'subscription' | 'activity' | 'analytics';

@Component({
  selector: 'app-user-tenant-management',
  standalone: true,
  imports: [FormsModule, NgClass, DatePipe, DecimalPipe, TitleCasePipe],
  templateUrl: './user-tenant-management.component.html',
  styleUrl: './user-tenant-management.component.scss',
})
export class UserTenantManagementComponent implements OnInit {
  private readonly svc = inject(UserTenantManagementService);
  private readonly auth = inject(AdminAuthService);

  // ── Permission gating (matches AdminRole enum) ──────────────────────
  readonly role = computed(() => this.auth.user()?.role ?? null);
  readonly canWrite = computed(
    () => this.role() === 'SUPER_ADMIN' || this.role() === 'SUPPORT_ADMIN',
  );
  readonly isSuperAdmin = computed(() => this.role() === 'SUPER_ADMIN');

  // ── Data ────────────────────────────────────────────────────────────
  readonly tenants = signal<UtmTenant[]>([]);
  readonly summary = signal<UtmSummary | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  readonly today = new Date();

  // ── Filters ─────────────────────────────────────────────────────────
  searchQuery = '';
  activeStatusFilter = 'ALL';
  activePlanFilter = 'ALL';
  // Tenant status is ACTIVE/SUSPENDED (TenantStatus enum). TRIAL is a *subscription*
  // status, surfaced here as a one-click filter alongside the tenant statuses.
  readonly statusFilters = ['ALL', 'ACTIVE', 'TRIAL', 'SUSPENDED'];
  readonly planFilters = ['ALL', 'STARTER', 'GROWTH', 'PRO', 'ENTERPRISE'];
  // KOS UserRole has exactly these six values (ordinal enum) — no ADMIN.
  readonly roleOptions: KosUserRole[] = [
    'OWNER',
    'CHEF',
    'WAITER',
    'MANAGER',
    'BILLING_ASSISTANT',
    'CASHIER',
  ];
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  // ── Side panel ──────────────────────────────────────────────────────
  readonly showDetailsPanel = signal(false);
  readonly selectedDetail = signal<UtmTenantDetail | null>(null);
  readonly selectedUsage = signal<UtmUsage | null>(null);
  readonly detailLoading = signal(false);
  activeTab: DetailTab = 'overview';

  // ── Modals ──────────────────────────────────────────────────────────
  readonly modal = signal<ModalKind>(null);
  readonly modalTenant = signal<UtmTenant | null>(null);
  readonly actionBusy = signal(false);
  readonly actionResult = signal<string | null>(null);
  newRole: KosUserRole = 'MANAGER';
  reasonText = '';

  // ── Derived: summary cards (real data; suspicious hidden if null) ────
  readonly summaryCards = computed(() => {
    const s = this.summary();
    if (!s) return [];
    const cards = [
      { label: 'Total Tenants', value: s.totalTenants, sub: 'All restaurants', iconKey: 'tenants', iconBg: '#EFF6FF', iconColor: '#2563EB' },
      { label: 'Active Users', value: s.activeUsers, sub: 'Currently active', iconKey: 'active', iconBg: '#F0FDF4', iconColor: '#16A34A' },
      { label: 'Suspended', value: s.suspended, sub: 'Access blocked', iconKey: 'suspended', iconBg: '#FFF7ED', iconColor: '#EA580C' },
      { label: 'Premium Plans', value: s.premiumPlans, sub: 'PRO + Enterprise', iconKey: 'premium', iconBg: '#F5F3FF', iconColor: '#7C3AED' },
      { label: 'Trial Accounts', value: s.trialAccounts, sub: 'On trial', iconKey: 'trial', iconBg: '#ECFDF5', iconColor: '#059669' },
    ];
    // Only show the suspicious-flags card when there's a real source.
    if (s.suspiciousFlags != null) {
      cards.splice(3, 0, {
        label: 'Suspicious Flags', value: s.suspiciousFlags, sub: 'Flagged events',
        iconKey: 'flags', iconBg: '#FFF1F2', iconColor: '#E11D48',
      });
    }
    return cards;
  });

  readonly suspiciousTenants = computed(() =>
    this.tenants().filter((t) => t.activityLevel !== 'normal' || t.suspiciousFlags > 0),
  );

  // ── Lifecycle ───────────────────────────────────────────────────────
  ngOnInit(): void {
    this.reload();
    this.loadSummary();
  }

  // ── Loaders ─────────────────────────────────────────────────────────
  reload(): void {
    this.loading.set(true);
    this.error.set(null);
    // "TRIAL" is a subscription status, not a tenant status — route it to the right param.
    const isTrial = this.activeStatusFilter === 'TRIAL';
    this.svc
      .list({
        search: this.searchQuery.trim() || undefined,
        status: isTrial ? 'ALL' : this.activeStatusFilter,
        subscriptionStatus: isTrial ? 'TRIAL' : undefined,
        plan: this.activePlanFilter,
      })
      .subscribe({
        next: (p) => {
          this.tenants.set(p.content ?? []);
          this.loading.set(false);
        },
        error: (e) => {
          this.error.set(this.msg(e, 'Failed to load tenants'));
          this.loading.set(false);
        },
      });
  }

  private loadSummary(): void {
    this.svc.summary().subscribe({
      next: (s) => this.summary.set(s),
      error: () => this.summary.set(null),
    });
  }

  // ── Filters ─────────────────────────────────────────────────────────
  onSearchChange(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => this.reload(), 350);
  }

  setStatusFilter(f: string): void {
    this.activeStatusFilter = f;
    this.reload();
  }

  setPlanFilter(f: string): void {
    this.activePlanFilter = f;
    this.reload();
  }

  clearFilters(): void {
    this.searchQuery = '';
    this.activeStatusFilter = 'ALL';
    this.activePlanFilter = 'ALL';
    this.reload();
  }

  // ── Side panel ──────────────────────────────────────────────────────
  openDetails(t: UtmTenant): void {
    this.showDetailsPanel.set(true);
    this.activeTab = 'overview';
    this.selectedDetail.set(null);
    this.selectedUsage.set(null);
    this.detailLoading.set(true);

    this.svc.detail(t.id).subscribe({
      next: (d) => {
        this.selectedDetail.set(d);
        this.detailLoading.set(false);
      },
      error: () => {
        // Fall back to the row data so the panel still renders.
        this.selectedDetail.set({ ...t, subscription: null, usage: null, activity: [] });
        this.detailLoading.set(false);
      },
    });

    this.svc.usage(t.id).subscribe({
      next: (u) => this.selectedUsage.set(u),
      error: () => this.selectedUsage.set(null),
    });
  }

  closeDetails(): void {
    this.showDetailsPanel.set(false);
    this.selectedDetail.set(null);
    this.selectedUsage.set(null);
  }

  setDetailTab(tab: DetailTab): void {
    this.activeTab = tab;
  }

  // ── Modals ──────────────────────────────────────────────────────────
  openModal(kind: Exclude<ModalKind, null>, t: UtmTenant): void {
    this.modalTenant.set(t);
    this.modal.set(kind);
    this.actionResult.set(null);
    this.reasonText = '';
    if (kind === 'role') this.newRole = (t.role ?? 'MANAGER') as KosUserRole;
  }

  closeModal(): void {
    this.modal.set(null);
    this.modalTenant.set(null);
    this.actionBusy.set(false);
    this.reasonText = '';
  }

  // ── Actions ─────────────────────────────────────────────────────────
  /** Resolve the owner user id for user-level actions; null → surface an honest error. */
  private ownerUserId(t: UtmTenant): number | null {
    if (t.ownerUserId == null) {
      this.actionBusy.set(false);
      this.actionResult.set('No owner user is linked to this tenant, so this action cannot target an account.');
      return null;
    }
    return t.ownerUserId;
  }

  confirmRoleChange(): void {
    const t = this.modalTenant();
    if (!t) return;
    this.actionBusy.set(true);
    const uid = this.ownerUserId(t);
    if (uid == null) return;
    this.svc.changeRole(uid, { role: this.newRole, reason: this.reasonText }).subscribe({
      next: () => this.afterAction(`Role changed to ${this.newRole}.`),
      error: (e) => this.actionError(e, 'Role change failed'),
    });
  }

  confirmSuspend(): void {
    const t = this.modalTenant();
    if (!t) return;
    this.actionBusy.set(true);
    const isSuspended = t.status === 'SUSPENDED';
    const call = isSuspended
      ? this.svc.reactivate(t.id, this.reasonText)
      : this.svc.suspend(t.id, this.reasonText);
    call.subscribe({
      next: () => this.afterAction(isSuspended ? 'Tenant reactivated.' : 'Tenant suspended.'),
      error: (e) => this.actionError(e, 'Action failed'),
    });
  }

  confirmReset(): void {
    const t = this.modalTenant();
    if (!t) return;
    this.actionBusy.set(true);
    const uid = this.ownerUserId(t);
    if (uid == null) return;
    this.svc.resetPassword(uid).subscribe({
      next: (r) =>
        this.afterAction(
          r?.temporaryPassword
            ? `Reset done. Temporary password: ${r.temporaryPassword}`
            : 'Password reset link sent.',
          false,
        ),
      error: (e) => this.actionError(e, 'Reset failed'),
    });
  }

  confirmForceLogout(): void {
    const t = this.modalTenant();
    if (!t) return;
    this.actionBusy.set(true);
    const uid = this.ownerUserId(t);
    if (uid == null) return;
    this.svc.forceLogout(uid, this.reasonText).subscribe({
      next: (r) => this.afterAction(r?.message ?? 'Sessions revoked.', false),
      error: (e) => this.actionError(e, 'Force-logout failed'),
    });
  }

  confirmDelete(): void {
    const t = this.modalTenant();
    if (!t) return;
    this.actionBusy.set(true);
    const uid = this.ownerUserId(t);
    if (uid == null) return;
    this.svc.softDelete(uid, this.reasonText).subscribe({
      next: () => this.afterAction('User soft-deleted (disabled).'),
      error: (e) => this.actionError(e, 'Delete failed'),
    });
  }

  private afterAction(message: string, reload = true): void {
    this.actionBusy.set(false);
    this.actionResult.set(message);
    if (reload) {
      this.reload();
      this.loadSummary();
    }
    // Auto-close non-informational confirmations.
    if (reload) setTimeout(() => this.closeModal(), 900);
  }

  private actionError(e: unknown, fallback: string): void {
    this.actionBusy.set(false);
    this.actionResult.set(this.msg(e, fallback));
  }

  private msg(e: unknown, fallback: string): string {
    const err = e as { error?: { message?: string }; message?: string };
    return err?.error?.message || err?.message || fallback;
  }

  // ── Style helpers (ported from the mockup) ──────────────────────────
  getStatusClass(status: string): string {
    const m: Record<string, string> = {
      ACTIVE: 'status-success',
      SUSPENDED: 'status-warning',
      PENDING: 'status-info',
      DELETED: 'status-error',
    };
    return m[(status || '').toUpperCase()] || '';
  }

  getPlanClass(plan: string | null): string {
    const m: Record<string, string> = {
      STARTER: 'plan-starter',
      GROWTH: 'plan-growth',
      PRO: 'plan-pro',
      ENTERPRISE: 'plan-enterprise',
    };
    return m[(plan || '').toUpperCase()] || 'plan-starter';
  }

  getSubStatusClass(sub: string | null): string {
    const m: Record<string, string> = {
      TRIAL: 'sub-trial',
      ACTIVE: 'sub-active',
      EXPIRED: 'sub-expired',
      CANCELLED: 'sub-expired',
    };
    return m[(sub || '').toUpperCase()] || 'sub-active';
  }

  getActivityClass(level: string): string {
    const m: Record<string, string> = {
      normal: 'dot-success',
      suspicious: 'dot-warning',
      blocked: 'dot-error',
    };
    return m[level] || '';
  }

  getLogClass(status: string): string {
    const m: Record<string, string> = {
      success: 'log-info',
      failed: 'log-warn',
      blocked: 'log-error',
    };
    return m[status] || 'log-info';
  }

  storagePercent(u: UtmUsage | null): number | null {
    if (!u || u.storageUsedMb == null || u.storageMaxMb == null || u.storageMaxMb === 0) return null;
    return Math.round((u.storageUsedMb / u.storageMaxMb) * 100);
  }

  staffPercent(u: UtmUsage | null): number | null {
    if (!u || u.activeStaff == null || u.maxStaff == null || u.maxStaff === 0) return null;
    return Math.round((u.activeStaff / u.maxStaff) * 100);
  }

  initial(name: string | null | undefined): string {
    return (name || '?').trim().charAt(0).toUpperCase();
  }
}
