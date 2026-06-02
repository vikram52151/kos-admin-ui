import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AiSmartControlService } from '../../core/services/ai-smart-control.service';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import {
  AiOverview,
  Anomaly,
  ChurnPrediction,
  RevenueForecast,
  RevenuePoint,
  RiskAlert,
} from './ai-smart-control.model';

type TabKey = 'overview' | 'anomaly' | 'churn' | 'revenue' | 'scale' | 'risk';

@Component({
  selector: 'app-ai-smart-control',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './ai-smart-control.component.html',
  styleUrls: ['./ai-smart-control.component.scss'],
})
export class AiSmartControlComponent implements OnInit {
  private service = inject(AiSmartControlService);
  private auth = inject(AdminAuthService);

  // ── tab state ──
  activeTab = signal<TabKey>('overview');
  tabs: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'AI Overview' },
    { key: 'anomaly', label: 'Anomaly Detection' },
    { key: 'churn', label: 'Churn Prediction' },
    { key: 'revenue', label: 'Revenue Forecast' },
    { key: 'scale', label: 'Auto-Scale' },
    { key: 'risk', label: 'Risk Alerts' },
  ];
  setTab(k: TabKey): void { this.activeTab.set(k); }

  today = new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });

  // ── write permission: SUPER_ADMIN + SUPPORT_ADMIN ──
  canWrite = computed(() => {
    const role = this.auth.user()?.role;
    return role === 'SUPER_ADMIN' || role === 'SUPPORT_ADMIN';
  });

  // ── data signals ──
  overview = signal<AiOverview | null>(null);
  anomalies = signal<Anomaly[]>([]);
  churn = signal<ChurnPrediction[]>([]);
  forecast = signal<RevenueForecast | null>(null);
  riskAlerts = signal<RiskAlert[]>([]);

  loading = signal(true);
  error = signal<string | null>(null);

  // ── derived counts (real) ──
  openAnomalies = computed(() => this.anomalies().filter(a => a.status === 'open').length);
  resolvedAnomalies = computed(() => this.anomalies().filter(a => a.status === 'resolved').length);
  highChurnCount = computed(() => this.churn().filter(c => c.riskLevel === 'high').length);
  activeRisks = computed(() => this.riskAlerts().filter(r => r.status === 'active').length);
  monitoringRisks = computed(() => this.riskAlerts().filter(r => r.status === 'monitoring').length);

  // overview top churn / alerts (snapshots)
  topChurn = computed(() => this.churn().slice(0, 4));
  topAlerts = computed(() => this.riskAlerts().slice(0, 4));

  // forecast scaling for bars
  maxForecast = computed(() => {
    const s = this.forecast()?.series ?? [];
    return s.reduce((m, p) => Math.max(m, p.actual ?? p.predicted), 1);
  });

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.loading.set(true);
    this.error.set(null);

    this.service.getOverview().subscribe({
      next: d => this.overview.set(d),
      error: () => this.error.set('Failed to load AI overview'),
    });
    this.service.getAnomalies().subscribe({
      next: d => { this.anomalies.set(d); this.loading.set(false); },
      error: () => { this.error.set('Failed to load anomalies'); this.loading.set(false); },
    });
    this.service.getChurn().subscribe({
      next: d => this.churn.set(d),
      error: () => this.error.set('Failed to load churn predictions'),
    });
    this.service.getRevenueForecast().subscribe({
      next: d => this.forecast.set(d),
      error: () => this.error.set('Failed to load revenue forecast'),
    });
    this.service.getRiskAlerts().subscribe({
      next: d => this.riskAlerts.set(d),
      error: () => this.error.set('Failed to load risk alerts'),
    });
  }

  // ── actions (gated; refresh affected lists after) ──
  acknowledgeAnomaly(a: Anomaly): void {
    if (!this.canWrite() || a.status === 'resolved') return;
    this.service.acknowledgeAnomaly(a.id).subscribe({
      next: () => {
        this.service.getAnomalies().subscribe({ next: d => this.anomalies.set(d) });
        this.service.getOverview().subscribe({ next: d => this.overview.set(d) });
      },
    });
  }

  resolveAlert(r: RiskAlert): void {
    if (!this.canWrite() || r.status === 'resolved') return;
    this.service.resolveAlert(r.id).subscribe({
      next: () => {
        this.service.getRiskAlerts().subscribe({ next: d => this.riskAlerts.set(d) });
        this.service.getOverview().subscribe({ next: d => this.overview.set(d) });
      },
    });
  }

  // ── presentation helpers ──
  getSeverityClass(s: string): string {
    const m: Record<string, string> = { low: 'sev-low', medium: 'sev-med', high: 'sev-high', critical: 'sev-crit' };
    return m[s] ?? 'sev-low';
  }
  getAnomalyStatusClass(s: string): string {
    const m: Record<string, string> = { open: 'as-open', acknowledged: 'as-ack', resolved: 'as-resolved' };
    return m[s] ?? 'as-open';
  }
  getRiskStatusClass(s: string): string {
    const m: Record<string, string> = { active: 'rs-active', monitoring: 'rs-monitor', resolved: 'rs-resolved' };
    return m[s] ?? 'rs-active';
  }
  getChurnBarColor(p: number): string {
    return p >= 70 ? '#DC2626' : p >= 45 ? '#D97706' : '#16A34A';
  }
  getPlanClass(plan: string): string {
    return 'plan-' + (plan ?? '').toLowerCase().replace('+', 'plus').replace(/\s+/g, '');
  }
  getForecastBarH(val: number | null): number {
    if (!val) return 0;
    return Math.round((val / this.maxForecast()) * 100);
  }
  isProjected(p: RevenuePoint): boolean {
    return p.actual === null || p.actual === undefined;
  }

  // ₹ in lakhs for display
  lakhs(v: number | null | undefined): string {
    if (v === null || v === undefined) return '—';
    return '₹' + (v / 100000).toFixed(2) + 'L';
  }
  shortMonth(ym: string): string {
    // "2026-03" -> "Mar"
    const parts = (ym ?? '').split('-');
    if (parts.length < 2) return ym;
    const idx = parseInt(parts[1], 10) - 1;
    const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return names[idx] ?? ym;
  }
  titleCase(s: string): string {
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  firstChar(s: string): string {
    return (s ?? '?').charAt(0).toUpperCase();
  }
}
