import { DatePipe, DecimalPipe, NgClass, TitleCasePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import { PlanResponse } from '../../core/models/plan';
import {
  PaymentLog,
  PromoCode,
  RefundRequest,
  RegionalPrice,
  RevenueMetrics,
  TaxConfig
} from '../../core/models/subscription-revenue';
import { PlanService } from '../../core/services/plan.service';
import { SubscriptionRevenueService } from '../../core/services/subscription-revenue.service';

type TabKey = 'plans' | 'revenue' | 'promos' | 'payments' | 'refunds' | 'tax' | 'regional';

interface MetricCard {
  label: string;
  value: string;
  na: boolean;
  iconKey: string;
  iconBg: string;
  iconColor: string;
  sub: string;
}

const REGIONS = ['IN', 'US', 'EU', 'SEA'] as const;

@Component({
  selector: 'app-subscription-revenue',
  imports: [FormsModule, DatePipe, DecimalPipe, TitleCasePipe, NgClass],
  templateUrl: './subscription-revenue.component.html',
  styleUrl: './subscription-revenue.component.scss'
})
export class SubscriptionRevenueComponent implements OnInit, OnDestroy {
  private readonly srv = inject(SubscriptionRevenueService);
  private readonly planSrv = inject(PlanService);
  readonly auth = inject(AdminAuthService);

  readonly today = new Date();
  readonly regions = REGIONS;
  readonly tabs: { key: TabKey; label: string }[] = [
    { key: 'plans', label: 'Plans' },
    { key: 'revenue', label: 'Revenue Analytics' },
    { key: 'promos', label: 'Promo Codes' },
    { key: 'payments', label: 'Payment Logs' },
    { key: 'refunds', label: 'Refunds' },
    { key: 'tax', label: 'GST / Tax' },
    { key: 'regional', label: 'Regional Pricing' }
  ];

  readonly activeTab = signal<TabKey>('plans');

  // ── Data signals ──────────────────────────────────────────
  readonly metrics = signal<RevenueMetrics | null>(null);
  readonly plans = signal<PlanResponse[]>([]);
  readonly promoCodes = signal<PromoCode[]>([]);
  readonly payments = signal<PaymentLog[]>([]);
  readonly refunds = signal<RefundRequest[]>([]);
  readonly taxConfigs = signal<TaxConfig[]>([]);
  readonly regionalPrices = signal<RegionalPrice[]>([]);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly isSuperAdmin = computed(() => this.auth.user()?.role === 'SUPER_ADMIN');

  // ── Modal state ───────────────────────────────────────────
  readonly showPromoModal = signal(false);
  readonly showInvoiceModal = signal(false);
  readonly showRefundModal = signal(false);
  readonly showPriceEditModal = signal(false);
  readonly showTaxModal = signal(false);

  readonly selectedPayment = signal<PaymentLog | null>(null);
  readonly selectedRefund = signal<RefundRequest | null>(null);
  readonly selectedPlan = signal<PlanResponse | null>(null);

  editingPrice = 0;
  editingDurationDays = 30;

  newPromo = {
    code: '',
    type: 'percent' as 'percent' | 'flat',
    value: 0,
    maxUses: 100,
    expiryDate: '',
    applicablePlan: 'STARTER'
  };

  newTax = {
    region: 'IN',
    taxName: '',
    rate: 0,
    registrationNo: '',
    active: true
  };

  private revenueTimer: ReturnType<typeof setInterval> | null = null;

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit(): void {
    this.refreshAll();
    // Live refresh of the revenue header, matching the dashboard's 5s cadence.
    this.revenueTimer = setInterval(() => this.loadMetrics(true), 8000);
  }

  ngOnDestroy(): void {
    if (this.revenueTimer) clearInterval(this.revenueTimer);
  }

  setTab(key: TabKey): void {
    this.activeTab.set(key);
  }

  refreshAll(): void {
    this.loading.set(true);
    this.error.set(null);
    this.loadMetrics();
    this.loadPlans();
    this.loadPromoCodes();
    this.loadPayments();
    this.loadRefunds();
    this.loadTaxConfigs();
    this.loadRegionalPrices();
  }

  private loadMetrics(silent = false): void {
    this.srv.revenueMetrics().subscribe({
      next: m => { this.metrics.set(m); if (!silent) this.loading.set(false); },
      error: e => { if (!silent) { this.error.set(this.msg(e)); this.loading.set(false); } }
    });
  }

  private loadPlans(): void {
    this.planSrv.list().subscribe({
      next: p => this.plans.set(p),
      error: () => this.plans.set([])
    });
  }

  private loadPromoCodes(): void {
    this.srv.promoCodes().subscribe({
      next: p => this.promoCodes.set(p),
      error: () => this.promoCodes.set([])
    });
  }

  private loadPayments(): void {
    this.srv.payments(100).subscribe({
      next: p => this.payments.set(p),
      error: () => this.payments.set([])
    });
  }

  private loadRefunds(): void {
    this.srv.refunds().subscribe({
      next: r => this.refunds.set(r),
      error: () => this.refunds.set([])
    });
  }

  private loadTaxConfigs(): void {
    this.srv.taxConfigs().subscribe({
      next: t => this.taxConfigs.set(t),
      error: () => this.taxConfigs.set([])
    });
  }

  private loadRegionalPrices(): void {
    this.srv.regionalPrices().subscribe({
      next: r => this.regionalPrices.set(r),
      error: () => this.regionalPrices.set([])
    });
  }

  // ── Derived: metric cards ─────────────────────────────────
  readonly cards = computed<MetricCard[]>(() => {
    const m = this.metrics();
    if (!m) return [];
    return [
      {
        label: 'Monthly Recurring Revenue', value: '₹' + this.fmtMoney(m.mrr), na: m.mrr === null,
        iconKey: 'mrr', iconBg: '#F5F3FF', iconColor: '#7C3AED', sub: 'Active subscriptions'
      },
      {
        label: 'Annual Recurring Revenue', value: '₹' + this.fmtMoney(m.arr), na: m.arr === null,
        iconKey: 'arr', iconBg: '#EFF6FF', iconColor: '#2563EB', sub: 'MRR × 12'
      },
      {
        label: 'Active Subscriptions', value: this.fmtInt(m.activeSubscriptions), na: m.activeSubscriptions === null,
        iconKey: 'subs', iconBg: '#F0FDF4', iconColor: '#16A34A',
        sub: (m.newSubscriptionsThisMonth ?? 0) + ' new this month'
      },
      {
        label: 'Churn Rate', value: m.churnRate === null ? 'N/A' : m.churnRate + '%', na: m.churnRate === null,
        iconKey: 'churn', iconBg: '#FFF1F2', iconColor: '#E11D48',
        sub: m.churnRate === null ? 'No cancellation timeline' : 'This month'
      },
      {
        label: 'Avg Revenue Per User', value: '₹' + this.fmtMoney(m.arpu), na: m.arpu === null,
        iconKey: 'arpu', iconBg: '#ECFDF5', iconColor: '#059669', sub: 'MRR / active subs'
      },
      {
        label: 'Payment Failures', value: m.paymentFailures === null ? 'N/A' : this.fmtInt(m.paymentFailures),
        na: m.paymentFailures === null,
        iconKey: 'failures', iconBg: '#FFF7ED', iconColor: '#EA580C',
        sub: m.paymentFailures === null ? 'Not tracked by platform' : 'This month'
      }
    ];
  });

  // ── Derived: charts ───────────────────────────────────────
  readonly mrrTrend = computed(() => this.metrics()?.mrrTrend ?? []);
  readonly mrrMax = computed(() => {
    const vals = this.mrrTrend().map(p => p.value);
    return vals.length ? Math.max(...vals, 1) : 1;
  });
  mrrBarHeight(value: number): number {
    return Math.max(4, Math.round((value / this.mrrMax()) * 100));
  }

  readonly planDistribution = computed(() => this.metrics()?.planDistribution ?? []);
  readonly totalDistSubscribers = computed(() =>
    this.planDistribution().reduce((a, b) => a + (b.count ?? 0), 0));
  planBarWidth(count: number): number {
    const total = this.totalDistSubscribers();
    return total === 0 ? 0 : Math.round((count / total) * 100);
  }

  // ── Payment log derived stats ─────────────────────────────
  paymentCount(status: string): number {
    return this.payments().filter(p => p.status === status).length;
  }
  refundCount(status: string): number {
    return this.refunds().filter(r => r.status === status).length;
  }

  // ── Regional pricing lookup ───────────────────────────────
  priceFor(planId: number, region: string): RegionalPrice | null {
    return this.regionalPrices().find(p => p.planId === planId && p.region === region) ?? null;
  }

  // ── Actions: Plans (real CRUD) ────────────────────────────
  openPriceEdit(plan: PlanResponse): void {
    this.selectedPlan.set(plan);
    this.editingPrice = plan.price ?? 0;
    this.editingDurationDays = plan.durationDays ?? 30;
    this.showPriceEditModal.set(true);
  }

  adjustPrice(delta: number): void {
    this.editingPrice = Math.max(0, this.editingPrice + delta);
  }

  confirmPriceChange(): void {
    const plan = this.selectedPlan();
    if (!plan) return;
    this.planSrv.update(plan.id, {
      price: this.editingPrice,
      durationDays: this.editingDurationDays
    }).subscribe({
      next: () => { this.closeModals(); this.loadPlans(); this.loadMetrics(true); },
      error: e => alert(this.msg(e))
    });
  }

  // ── Actions: Promo codes ──────────────────────────────────
  openPromoModal(): void {
    this.newPromo = { code: '', type: 'percent', value: 0, maxUses: 100, expiryDate: '', applicablePlan: 'STARTER' };
    this.showPromoModal.set(true);
  }

  addPromoCode(): void {
    if (!this.newPromo.code.trim()) return;
    this.srv.createPromoCode({
      code: this.newPromo.code.trim().toUpperCase(),
      type: this.newPromo.type,
      value: this.newPromo.value,
      maxUses: this.newPromo.maxUses,
      expiryDate: this.newPromo.expiryDate || null,
      applicablePlans: [this.newPromo.applicablePlan]
    }).subscribe({
      next: () => { this.closeModals(); this.loadPromoCodes(); },
      error: e => alert(this.msg(e))
    });
  }

  deactivatePromo(promo: PromoCode): void {
    this.srv.deactivatePromoCode(promo.id).subscribe({
      next: () => this.loadPromoCodes(),
      error: e => alert(this.msg(e))
    });
  }

  // ── Actions: Payments / invoice ───────────────────────────
  openInvoiceModal(log: PaymentLog): void {
    this.selectedPayment.set(log);
    this.showInvoiceModal.set(true);
  }

  downloadInvoice(): void {
    const log = this.selectedPayment();
    if (!log) return;
    const content =
      `INVOICE\n\n${log.invoiceId}\n` +
      `Tenant: ${log.tenantName ?? log.tenantId ?? '—'}\n` +
      `Plan: ${log.planName ?? '—'}\n` +
      `Amount: ₹${log.amount}\n` +
      `Date: ${log.date ?? '—'}\n` +
      `Status: ${log.status}`;
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${log.invoiceId}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── Actions: Refunds ──────────────────────────────────────
  openRefundModal(refund: RefundRequest): void {
    this.selectedRefund.set(refund);
    this.showRefundModal.set(true);
  }

  approveRefund(): void {
    const r = this.selectedRefund();
    if (!r) return;
    this.srv.approveRefund(r.id).subscribe({
      next: () => { this.closeModals(); this.loadRefunds(); },
      error: e => alert(this.msg(e))
    });
  }

  rejectRefund(): void {
    const r = this.selectedRefund();
    if (!r) return;
    this.srv.rejectRefund(r.id).subscribe({
      next: () => { this.closeModals(); this.loadRefunds(); },
      error: e => alert(this.msg(e))
    });
  }

  // ── Actions: Tax ──────────────────────────────────────────
  openTaxModal(): void {
    this.newTax = { region: 'IN', taxName: '', rate: 0, registrationNo: '', active: true };
    this.showTaxModal.set(true);
  }

  saveTax(): void {
    if (!this.newTax.taxName.trim()) return;
    this.srv.saveTaxConfig({
      region: this.newTax.region,
      taxName: this.newTax.taxName.trim(),
      rate: this.newTax.rate,
      active: this.newTax.active,
      registrationNo: this.newTax.registrationNo || null
    }).subscribe({
      next: () => { this.closeModals(); this.loadTaxConfigs(); },
      error: e => alert(this.msg(e))
    });
  }

  toggleTax(tax: TaxConfig): void {
    this.srv.toggleTaxConfig(tax.id).subscribe({
      next: () => this.loadTaxConfigs(),
      error: e => alert(this.msg(e))
    });
  }

  // ── Modal close ───────────────────────────────────────────
  closeModals(): void {
    this.showPromoModal.set(false);
    this.showInvoiceModal.set(false);
    this.showRefundModal.set(false);
    this.showPriceEditModal.set(false);
    this.showTaxModal.set(false);
    this.selectedPayment.set(null);
    this.selectedRefund.set(null);
    this.selectedPlan.set(null);
  }

  readonly anyModalOpen = computed(() =>
    this.showPromoModal() || this.showInvoiceModal() || this.showRefundModal() ||
    this.showPriceEditModal() || this.showTaxModal());

  // ── CSS helpers ───────────────────────────────────────────
  paymentStatusClass(s: string): string {
    return { success: 'ps-success', failed: 'ps-failed', refunded: 'ps-refunded', pending: 'ps-pending' }[s] ?? '';
  }
  refundStatusClass(s: string): string {
    return { pending: 'rs-pending', approved: 'rs-approved', rejected: 'rs-rejected' }[s] ?? '';
  }
  promoStatusClass(s: string): string {
    return { active: 'promo-active', expired: 'promo-expired', exhausted: 'promo-exhausted' }[s] ?? '';
  }
  planBadgeClass(name: string | null): string {
    return {
      STARTER: 'plan-starter', GROWTH: 'plan-growth', PRO: 'plan-pro', ENTERPRISE: 'plan-enterprise'
    }[(name ?? '').toUpperCase()] ?? 'plan-starter';
  }

  formatMoney(value: number | null): string {
    return value === null ? 'N/A' : '₹' + this.fmtMoney(value);
  }

  usagePct(used: number, max: number): number {
    return max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  }

  // ── Formatting ────────────────────────────────────────────
  private fmtInt(n: number | null): string {
    return n === null ? 'N/A' : Math.round(n).toLocaleString('en-IN');
  }
  private fmtMoney(n: number | null): string {
    if (n === null) return 'N/A';
    if (n >= 100000) return (n / 100000).toFixed(2) + 'L';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return Math.round(n).toString();
  }
  private msg(e: any): string {
    return e?.error?.message ?? 'Request failed';
  }
}
