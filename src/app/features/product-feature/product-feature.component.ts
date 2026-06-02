import { DatePipe, DecimalPipe, NgClass, TitleCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import { PlanResponse } from '../../core/models/plan';
import {
  AbStatus,
  AbTest,
  FeatureFlag,
  PricingRule,
  Product,
  ProductFeatureSummary,
  ProductStatus,
  PricingType,
  Rollout,
  RolloutStage
} from '../../core/models/product-feature';
import { PlanService } from '../../core/services/plan.service';
import { ProductFeatureService } from '../../core/services/product-feature.service';

type TabKey =
  | 'products' | 'inventory' | 'pricing' | 'flags'
  | 'visibility' | 'abtesting' | 'rollout';

interface StatCard {
  label: string;
  value: number;
  sub: string;
  iconBg: string;
  iconColor: string;
}

const PRODUCT_CATEGORIES = [
  'Core', 'Kitchen', 'Operations', 'Notifications',
  'Reporting', 'Frontend', 'Marketing', 'Enterprise'
];

const FLAG_CATEGORIES = [
  'AI', 'Billing', 'Integrations', 'Marketing',
  'Notifications', 'Reporting', 'Security', 'UI', 'General'
];

@Component({
  selector: 'app-product-feature',
  imports: [FormsModule, DatePipe, DecimalPipe, TitleCasePipe, NgClass],
  templateUrl: './product-feature.component.html',
  styleUrl: './product-feature.component.scss'
})
export class ProductFeatureComponent implements OnInit {
  private readonly srv = inject(ProductFeatureService);
  private readonly planSrv = inject(PlanService);
  readonly auth = inject(AdminAuthService);

  protected readonly Math = Math;
  readonly today = new Date();

  readonly tabs: { key: TabKey; label: string }[] = [
    { key: 'products', label: 'Products' },
    { key: 'inventory', label: 'Inventory' },
    { key: 'pricing', label: 'Dynamic Pricing' },
    { key: 'flags', label: 'Feature Flags' },
    { key: 'visibility', label: 'Visibility' },
    { key: 'abtesting', label: 'A/B Testing' },
    { key: 'rollout', label: 'Gradual Rollout' }
  ];
  readonly activeTab = signal<TabKey>('products');

  readonly categories = PRODUCT_CATEGORIES;
  readonly flagCategories = ['All', ...FLAG_CATEGORIES];
  readonly allFlagCategories = FLAG_CATEGORIES;
  readonly activeFlagCategory = signal<string>('All');

  // ── Data signals ──────────────────────────────────────────
  readonly summaryData = signal<ProductFeatureSummary | null>(null);
  readonly products = signal<Product[]>([]);
  readonly pricingRules = signal<PricingRule[]>([]);
  readonly featureFlags = signal<FeatureFlag[]>([]);
  readonly abTests = signal<AbTest[]>([]);
  readonly rollouts = signal<Rollout[]>([]);
  readonly plans = signal<PlanResponse[]>([]);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  // Writes are gated SUPER_ADMIN + SUPPORT_ADMIN (mirrors backend @PreAuthorize).
  readonly canWrite = computed(() => {
    const r = this.auth.user()?.role;
    return r === 'SUPER_ADMIN' || r === 'SUPPORT_ADMIN';
  });

  /**
   * Plan tiers used for assign/visibility/target selectors. Sourced from the
   * REAL sellable plans (PlanService); falls back to the known tier names if
   * the plans endpoint has not resolved yet.
   */
  readonly allPlans = computed<string[]>(() => {
    const live = this.plans().map(p => p.planName).filter(Boolean);
    return live.length ? live : ['STARTER', 'GROWTH', 'PRO', 'ENTERPRISE'];
  });

  // ── Modal state ───────────────────────────────────────────
  readonly showProductModal = signal(false);
  readonly showRuleModal = signal(false);
  readonly showFlagModal = signal(false);
  readonly showAbModal = signal(false);
  readonly showRolloutModal = signal(false);

  readonly editingProduct = signal<Product | null>(null);
  readonly editingRule = signal<PricingRule | null>(null);
  readonly editingFlag = signal<FeatureFlag | null>(null);
  readonly editingAb = signal<AbTest | null>(null);
  readonly editingRollout = signal<Rollout | null>(null);

  readonly anyModalOpen = computed(() =>
    this.showProductModal() || this.showRuleModal() || this.showFlagModal() ||
    this.showAbModal() || this.showRolloutModal());

  // ── Forms (plain mutable objects, matches subscription-revenue pattern) ──
  productForm = this.blankProduct();
  ruleForm = this.blankRule();
  flagForm = this.blankFlag();
  abForm = this.blankAb();
  rolloutForm = this.blankRollout();

  // ══════════════════════════════════════════════════════════
  //  Lifecycle
  // ══════════════════════════════════════════════════════════
  ngOnInit(): void {
    this.refreshAll();
  }

  setTab(key: TabKey): void {
    this.activeTab.set(key);
  }

  refreshAll(): void {
    this.loading.set(true);
    this.error.set(null);
    this.loadPlans();
    this.loadSummary();
    this.loadProducts();
    this.loadPricingRules();
    this.loadFlags();
    this.loadAbTests();
    this.loadRollouts();
  }

  private loadPlans(): void {
    this.planSrv.list().subscribe({
      next: p => this.plans.set(p),
      error: () => this.plans.set([])
    });
  }
  private loadSummary(): void {
    this.srv.summary().subscribe({
      next: s => { this.summaryData.set(s); this.loading.set(false); },
      error: e => { this.error.set(this.msg(e)); this.loading.set(false); }
    });
  }
  private loadProducts(): void {
    this.srv.products().subscribe({
      next: p => this.products.set(p),
      error: () => this.products.set([])
    });
  }
  private loadPricingRules(): void {
    this.srv.pricingRules().subscribe({
      next: r => this.pricingRules.set(r),
      error: () => this.pricingRules.set([])
    });
  }
  private loadFlags(): void {
    this.srv.featureFlags().subscribe({
      next: f => this.featureFlags.set(f),
      error: () => this.featureFlags.set([])
    });
  }
  private loadAbTests(): void {
    this.srv.abTests().subscribe({
      next: t => this.abTests.set(t),
      error: () => this.abTests.set([])
    });
  }
  private loadRollouts(): void {
    this.srv.rollouts().subscribe({
      next: r => this.rollouts.set(r),
      error: () => this.rollouts.set([])
    });
  }

  // ══════════════════════════════════════════════════════════
  //  Derived
  // ══════════════════════════════════════════════════════════
  readonly cards = computed<StatCard[]>(() => {
    const s = this.summaryData();
    if (!s) return [];
    return [
      { label: 'Total Products', value: s.totalProducts, sub: `${s.activeProducts} active`, iconBg: '#EFF6FF', iconColor: '#2563EB' },
      { label: 'Feature Flags', value: s.totalFlags, sub: `${s.enabledFlags} enabled`, iconBg: '#F5F3FF', iconColor: '#7C3AED' },
      { label: 'A/B Tests', value: s.abTests, sub: `${s.runningAbTests} running`, iconBg: '#FEF3C7', iconColor: '#D97706' },
      { label: 'Rolling Out', value: s.rollingOut, sub: 'In progress', iconBg: '#F0FDF4', iconColor: '#16A34A' },
      { label: 'Low Stock Items', value: s.lowStockItems, sub: 'Needs attention', iconBg: '#FFF1F2', iconColor: '#E11D48' },
      { label: 'Dynamic Prices', value: s.dynamicPrices, sub: 'Dynamic / tiered', iconBg: '#ECFDF5', iconColor: '#059669' }
    ];
  });

  readonly lowStockProducts = computed(() =>
    this.products().filter(p => p.stock <= p.lowStockThreshold));

  readonly filteredFlags = computed(() => {
    const cat = this.activeFlagCategory();
    const flags = this.featureFlags();
    return cat === 'All' ? flags : flags.filter(f => f.category === cat);
  });

  initial(name: string): string {
    return (name?.trim()?.[0] ?? '?').toUpperCase();
  }

  // ══════════════════════════════════════════════════════════
  //  PRODUCTS
  // ══════════════════════════════════════════════════════════
  openAddProduct(): void {
    this.editingProduct.set(null);
    this.productForm = this.blankProduct();
    this.showProductModal.set(true);
  }

  openEditProduct(p: Product): void {
    this.editingProduct.set(p);
    this.productForm = {
      name: p.name,
      description: p.description ?? '',
      category: p.category,
      status: p.status,
      price: p.price,
      pricingType: p.pricingType,
      stock: p.stock,
      lowStockThreshold: p.lowStockThreshold,
      assignedPlans: [...p.assignedPlans]
    };
    this.showProductModal.set(true);
  }

  saveProduct(): void {
    if (!this.productForm.name.trim()) return;
    const body = {
      name: this.productForm.name.trim(),
      description: this.productForm.description || null,
      category: this.productForm.category,
      status: this.productForm.status,
      price: Number(this.productForm.price) || 0,
      pricingType: this.productForm.pricingType,
      stock: Number(this.productForm.stock) || 0,
      lowStockThreshold: Number(this.productForm.lowStockThreshold) || 0,
      assignedPlans: this.productForm.assignedPlans
    };
    const editing = this.editingProduct();
    const obs = editing
      ? this.srv.updateProduct(editing.id, body)
      : this.srv.createProduct(body);
    obs.subscribe({
      next: () => { this.closeModals(); this.loadProducts(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }

  toggleProductStatus(p: Product): void {
    this.srv.toggleProductStatus(p.id).subscribe({
      next: () => { this.loadProducts(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }

  deleteProduct(p: Product): void {
    if (!confirm(`Delete product "${p.name}"?`)) return;
    this.srv.deleteProduct(p.id).subscribe({
      next: () => { this.loadProducts(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }

  toggleProductPlan(plan: string): void {
    const i = this.productForm.assignedPlans.indexOf(plan);
    if (i === -1) this.productForm.assignedPlans.push(plan);
    else this.productForm.assignedPlans.splice(i, 1);
  }
  isProductPlanSelected(plan: string): boolean {
    return this.productForm.assignedPlans.includes(plan);
  }

  // ══════════════════════════════════════════════════════════
  //  PRICING RULES
  // ══════════════════════════════════════════════════════════
  openAddRule(): void {
    this.editingRule.set(null);
    this.ruleForm = this.blankRule();
    this.showRuleModal.set(true);
  }
  openEditRule(r: PricingRule): void {
    this.editingRule.set(r);
    this.ruleForm = {
      product: r.product,
      rule: r.rule,
      basePrice: r.basePrice,
      maxPrice: r.maxPrice,
      currentPrice: r.currentPrice,
      trigger: r.trigger ?? '',
      active: r.active
    };
    this.showRuleModal.set(true);
  }
  saveRule(): void {
    if (!this.ruleForm.product.trim() || !this.ruleForm.rule.trim()) return;
    const body = {
      product: this.ruleForm.product.trim(),
      rule: this.ruleForm.rule.trim(),
      basePrice: Number(this.ruleForm.basePrice) || 0,
      maxPrice: Number(this.ruleForm.maxPrice) || 0,
      currentPrice: Number(this.ruleForm.currentPrice) || 0,
      trigger: this.ruleForm.trigger || null,
      active: this.ruleForm.active
    };
    const editing = this.editingRule();
    const obs = editing
      ? this.srv.updatePricingRule(editing.id, body)
      : this.srv.createPricingRule(body);
    obs.subscribe({
      next: () => { this.closeModals(); this.loadPricingRules(); },
      error: e => alert(this.msg(e))
    });
  }
  toggleRule(r: PricingRule): void {
    this.srv.togglePricingRule(r.id).subscribe({
      next: () => this.loadPricingRules(),
      error: e => alert(this.msg(e))
    });
  }
  deleteRule(r: PricingRule): void {
    if (!confirm(`Delete pricing rule for "${r.product}"?`)) return;
    this.srv.deletePricingRule(r.id).subscribe({
      next: () => this.loadPricingRules(),
      error: e => alert(this.msg(e))
    });
  }

  // ══════════════════════════════════════════════════════════
  //  FEATURE FLAGS
  // ══════════════════════════════════════════════════════════
  openAddFlag(): void {
    this.editingFlag.set(null);
    this.flagForm = this.blankFlag();
    this.showFlagModal.set(true);
  }
  openEditFlag(f: FeatureFlag): void {
    this.editingFlag.set(f);
    this.flagForm = {
      key: f.key,
      name: f.name,
      description: f.description ?? '',
      enabled: f.enabled,
      visibleToPlans: [...f.visibleToPlans],
      category: f.category
    };
    this.showFlagModal.set(true);
  }
  saveFlag(): void {
    if (!this.flagForm.key.trim() || !this.flagForm.name.trim()) return;
    const body = {
      key: this.flagForm.key.trim(),
      name: this.flagForm.name.trim(),
      description: this.flagForm.description || null,
      enabled: this.flagForm.enabled,
      visibleToPlans: this.flagForm.visibleToPlans,
      category: this.flagForm.category
    };
    const editing = this.editingFlag();
    const obs = editing
      ? this.srv.updateFlag(editing.id, body)
      : this.srv.createFlag(body);
    obs.subscribe({
      next: () => { this.closeModals(); this.loadFlags(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  toggleFlag(f: FeatureFlag): void {
    this.srv.toggleFlag(f.id).subscribe({
      next: () => { this.loadFlags(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  deleteFlag(f: FeatureFlag): void {
    if (!confirm(`Delete feature flag "${f.name}"?`)) return;
    this.srv.deleteFlag(f.id).subscribe({
      next: () => { this.loadFlags(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  toggleFlagFormPlan(plan: string): void {
    const i = this.flagForm.visibleToPlans.indexOf(plan);
    if (i === -1) this.flagForm.visibleToPlans.push(plan);
    else this.flagForm.visibleToPlans.splice(i, 1);
  }
  isFlagFormPlanSelected(plan: string): boolean {
    return this.flagForm.visibleToPlans.includes(plan);
  }

  /**
   * Visibility tab — toggle a single plan on a persisted flag. Computes the
   * next set client-side and persists via the visibility endpoint.
   */
  toggleVisibility(f: FeatureFlag, plan: string): void {
    if (!this.canWrite()) return;
    const next = f.visibleToPlans.includes(plan)
      ? f.visibleToPlans.filter(p => p !== plan)
      : [...f.visibleToPlans, plan];
    this.srv.updateVisibility(f.id, next).subscribe({
      next: () => this.loadFlags(),
      error: e => alert(this.msg(e))
    });
  }

  // ══════════════════════════════════════════════════════════
  //  A/B TESTS  (conversions are manually recorded)
  // ══════════════════════════════════════════════════════════
  openAddAb(): void {
    this.editingAb.set(null);
    this.abForm = this.blankAb();
    this.showAbModal.set(true);
  }
  openEditAb(t: AbTest): void {
    this.editingAb.set(t);
    this.abForm = {
      name: t.name,
      hypothesis: t.hypothesis ?? '',
      variantA: t.variantA ?? '',
      variantB: t.variantB ?? '',
      splitPct: t.splitPct,
      status: t.status,
      startedAt: t.startedAt ?? '',
      conversionA: t.conversionA,
      conversionB: t.conversionB,
      participantCount: t.participantCount
    };
    this.showAbModal.set(true);
  }
  saveAb(): void {
    if (!this.abForm.name.trim()) return;
    const body = {
      name: this.abForm.name.trim(),
      hypothesis: this.abForm.hypothesis || null,
      variantA: this.abForm.variantA || null,
      variantB: this.abForm.variantB || null,
      splitPct: Number(this.abForm.splitPct) || 50,
      status: this.abForm.status,
      startedAt: this.abForm.startedAt || null,
      conversionA: Number(this.abForm.conversionA) || 0,
      conversionB: Number(this.abForm.conversionB) || 0,
      participantCount: Number(this.abForm.participantCount) || 0
    };
    const editing = this.editingAb();
    const obs = editing
      ? this.srv.updateAbTest(editing.id, body)
      : this.srv.createAbTest(body);
    obs.subscribe({
      next: () => { this.closeModals(); this.loadAbTests(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  changeAbStatus(t: AbTest, status: AbStatus): void {
    this.srv.changeAbTestStatus(t.id, status).subscribe({
      next: () => { this.loadAbTests(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  deleteAb(t: AbTest): void {
    if (!confirm(`Delete A/B test "${t.name}"?`)) return;
    this.srv.deleteAbTest(t.id).subscribe({
      next: () => { this.loadAbTests(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }

  // ══════════════════════════════════════════════════════════
  //  ROLLOUTS
  // ══════════════════════════════════════════════════════════
  openAddRollout(): void {
    this.editingRollout.set(null);
    this.rolloutForm = this.blankRollout();
    this.showRolloutModal.set(true);
  }
  openEditRollout(r: Rollout): void {
    this.editingRollout.set(r);
    this.rolloutForm = {
      featureName: r.featureName,
      description: r.description ?? '',
      stage: r.stage,
      rolloutPct: r.rolloutPct,
      targetPlans: [...r.targetPlans],
      startedAt: r.startedAt ?? ''
    };
    this.showRolloutModal.set(true);
  }
  saveRollout(): void {
    if (!this.rolloutForm.featureName.trim()) return;
    const body = {
      featureName: this.rolloutForm.featureName.trim(),
      description: this.rolloutForm.description || null,
      stage: this.rolloutForm.stage,
      rolloutPct: Number(this.rolloutForm.rolloutPct) || 0,
      targetPlans: this.rolloutForm.targetPlans,
      startedAt: this.rolloutForm.startedAt || null
    };
    const editing = this.editingRollout();
    const obs = editing
      ? this.srv.updateRollout(editing.id, body)
      : this.srv.createRollout(body);
    obs.subscribe({
      next: () => { this.closeModals(); this.loadRollouts(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  increaseRollout(r: Rollout, step: number): void {
    this.srv.increaseRollout(r.id, step).subscribe({
      next: () => { this.loadRollouts(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  pauseRollout(r: Rollout): void {
    this.srv.pauseRollout(r.id).subscribe({
      next: () => { this.loadRollouts(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  deleteRollout(r: Rollout): void {
    if (!confirm(`Delete rollout "${r.featureName}"?`)) return;
    this.srv.deleteRollout(r.id).subscribe({
      next: () => { this.loadRollouts(); this.loadSummary(); },
      error: e => alert(this.msg(e))
    });
  }
  toggleRolloutPlan(plan: string): void {
    const i = this.rolloutForm.targetPlans.indexOf(plan);
    if (i === -1) this.rolloutForm.targetPlans.push(plan);
    else this.rolloutForm.targetPlans.splice(i, 1);
  }
  isRolloutPlanSelected(plan: string): boolean {
    return this.rolloutForm.targetPlans.includes(plan);
  }

  // ══════════════════════════════════════════════════════════
  //  Shared
  // ══════════════════════════════════════════════════════════
  closeModals(): void {
    this.showProductModal.set(false);
    this.showRuleModal.set(false);
    this.showFlagModal.set(false);
    this.showAbModal.set(false);
    this.showRolloutModal.set(false);
    this.editingProduct.set(null);
    this.editingRule.set(null);
    this.editingFlag.set(null);
    this.editingAb.set(null);
    this.editingRollout.set(null);
  }

  // ── CSS class helpers (mirror the designed mockup) ──
  statusClass(s: string): string {
    return { active: 'ps-active', inactive: 'ps-inactive', archived: 'ps-archived' }[s] ?? 'ps-inactive';
  }
  pricingClass(t: string): string {
    return { fixed: 'pt-fixed', dynamic: 'pt-dynamic', tiered: 'pt-tiered' }[t] ?? 'pt-fixed';
  }
  rolloutStageClass(s: string): string {
    return { draft: 'rs-draft', rolling: 'rs-rolling', full: 'rs-full', paused: 'rs-paused' }[s] ?? 'rs-draft';
  }
  abStatusClass(s: string): string {
    return { running: 'ab-running', paused: 'ab-paused', completed: 'ab-completed' }[s] ?? 'ab-paused';
  }
  planChipClass(plan: string): string {
    return 'plan-' + (plan ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  }
  rolloutBarColor(pct: number): string {
    return pct === 100 ? '#16A34A' : pct >= 50 ? '#2563EB' : '#D97706';
  }
  stockBarColor(p: Product): string {
    if (p.stock <= p.lowStockThreshold) return '#DC2626';
    if (p.stock <= p.lowStockThreshold * 2) return '#D97706';
    return '#16A34A';
  }
  winnerVariant(t: AbTest): string {
    if (t.status !== 'completed') return '';
    return t.conversionB > t.conversionA ? 'B' : 'A';
  }

  // ── Blank form factories ──
  private blankProduct(): {
    name: string; description: string; category: string; status: ProductStatus;
    price: number; pricingType: PricingType; stock: number;
    lowStockThreshold: number; assignedPlans: string[];
  } {
    return {
      name: '', description: '', category: 'Core', status: 'active',
      price: 0, pricingType: 'fixed', stock: 0, lowStockThreshold: 10, assignedPlans: []
    };
  }
  private blankRule(): {
    product: string; rule: string; basePrice: number; maxPrice: number;
    currentPrice: number; trigger: string; active: boolean;
  } {
    return { product: '', rule: '', basePrice: 0, maxPrice: 0, currentPrice: 0, trigger: '', active: true };
  }
  private blankFlag(): {
    key: string; name: string; description: string; enabled: boolean;
    visibleToPlans: string[]; category: string;
  } {
    return { key: '', name: '', description: '', enabled: false, visibleToPlans: [], category: 'General' };
  }
  private blankAb(): {
    name: string; hypothesis: string; variantA: string; variantB: string;
    splitPct: number; status: AbStatus; startedAt: string;
    conversionA: number; conversionB: number; participantCount: number;
  } {
    return {
      name: '', hypothesis: '', variantA: '', variantB: '', splitPct: 50,
      status: 'running', startedAt: '', conversionA: 0, conversionB: 0, participantCount: 0
    };
  }
  private blankRollout(): {
    featureName: string; description: string; stage: RolloutStage;
    rolloutPct: number; targetPlans: string[]; startedAt: string;
  } {
    return { featureName: '', description: '', stage: 'draft', rolloutPct: 0, targetPlans: [], startedAt: '' };
  }

  private msg(e: any): string {
    return e?.error?.message ?? 'Request failed';
  }
}
