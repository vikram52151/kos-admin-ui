import { DatePipe, DecimalPipe, NgClass, TitleCasePipe } from '@angular/common';
import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import { LogEntryResponse, SystemMetricsResponse } from '../../core/models/system-metrics';
import { DashboardService } from '../../core/services/dashboard.service';

interface MetricCard {
  label: string;
  value: string;
  iconKey: string;
  iconBg: string;
  iconColor: string;
  sub?: string;
  progress?: number | null;
  progressColor?: string;
}

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, DecimalPipe, TitleCasePipe, NgClass, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss'
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly service = inject(DashboardService);
  readonly auth = inject(AdminAuthService);

  readonly metrics = signal<SystemMetricsResponse | null>(null);
  readonly logs = signal<LogEntryResponse[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly today = new Date();
  readonly showLogsViewer = signal(false);
  readonly showRegionPanel = signal(false);
  readonly showScalingPanel = signal(false);
  readonly activeLogFilter = signal<string>('ALL');
  readonly logFilters = ['ALL', 'ERROR', 'WARN', 'INFO', 'DEBUG'];

  readonly isSuperAdmin = computed(() => this.auth.user()?.role === 'SUPER_ADMIN');

  private metricsTimer: ReturnType<typeof setInterval> | null = null;
  private logsTimer: ReturnType<typeof setInterval> | null = null;

  /**
   * Infrastructure widgets the design shows but this single-node monolith has no
   * source for. Kept visible per product decision, but read-only and badged "N/A".
   */
  readonly regions = [
    { name: 'Primary', code: 'AP-SOUTH-1' }
  ];
  readonly scalingServices = [
    { name: 'Admin API', current: 1, min: 1, max: 1 }
  ];

  ngOnInit(): void {
    this.refresh();
    this.refreshLogs();
    this.metricsTimer = setInterval(() => this.refresh(true), 5000);
    this.logsTimer = setInterval(() => this.refreshLogs(), 5000);
  }

  ngOnDestroy(): void {
    if (this.metricsTimer) clearInterval(this.metricsTimer);
    if (this.logsTimer) clearInterval(this.logsTimer);
  }

  refresh(silent = false): void {
    if (!silent) this.loading.set(true);
    this.service.systemMetrics().subscribe({
      next: m => { this.metrics.set(m); this.loading.set(false); this.error.set(null); },
      error: e => { this.error.set(e?.error?.message ?? 'Failed to load metrics'); this.loading.set(false); }
    });
  }

  refreshLogs(): void {
    this.service.logs(this.activeLogFilter()).subscribe({
      next: l => this.logs.set(l)
    });
  }

  // ── Derived display ────────────────────────────────────
  readonly cards = computed<MetricCard[]>(() => {
    const m = this.metrics();
    if (!m) return [];
    return [
      {
        label: 'Active Users', value: this.fmtInt(m.activeUsers), iconKey: 'users',
        iconBg: '#EFF6FF', iconColor: '#2563EB', sub: 'Active subscriptions'
      },
      {
        label: 'Process Uptime', value: this.uptimeText(m.uptimeMillis), iconKey: 'uptime',
        iconBg: '#F0FDF4', iconColor: '#16A34A', sub: 'Since last restart'
      },
      {
        label: 'CPU Usage', value: m.cpuLoadPercent < 0 ? 'N/A' : this.round1(m.cpuLoadPercent) + '%',
        iconKey: 'cpu', iconBg: '#FFFBEB', iconColor: '#D97706',
        progress: m.cpuLoadPercent < 0 ? null : m.cpuLoadPercent, progressColor: '#D97706'
      },
      {
        label: 'Memory Usage', value: this.round1(m.memoryUsedPercent) + '%', iconKey: 'memory',
        iconBg: '#FFF1F2', iconColor: '#E11D48',
        progress: m.memoryUsedPercent, progressColor: '#E11D48',
        sub: `${this.fmtInt(m.memoryUsedMb)} / ${m.memoryMaxMb > 0 ? this.fmtInt(m.memoryMaxMb) : '?'} MB`
      },
      {
        label: 'DB Connections', value: this.fmtInt(m.dbActiveConnections), iconKey: 'db',
        iconBg: '#F0FDF4', iconColor: '#16A34A',
        sub: `Idle ${m.dbIdleConnections} · Max ${m.dbMaxPoolSize}`,
        progress: m.dbMaxPoolSize > 0 ? (m.dbActiveConnections / m.dbMaxPoolSize) * 100 : null,
        progressColor: '#16A34A'
      },
      {
        label: 'API Response', value: this.round0(m.apiAvgMs) + 'ms', iconKey: 'api',
        iconBg: '#EFF6FF', iconColor: '#2563EB',
        sub: `p99 ${this.round0(m.apiP99Ms)}ms · peak ${this.round0(m.apiPeakMs)}ms`
      },
      {
        label: 'Error Rate', value: this.round2(m.errorRatePercent) + '%', iconKey: 'error',
        iconBg: m.errorRatePercent > 5 ? '#FFF1F2' : '#F0FDF4',
        iconColor: m.errorRatePercent > 5 ? '#E11D48' : '#16A34A',
        sub: `${this.fmtInt(m.requestCount)} recent requests`
      },
      {
        label: 'Monthly Revenue', value: '₹' + this.fmtMoney(m.mrr), iconKey: 'revenue',
        iconBg: '#F5F3FF', iconColor: '#7C3AED', sub: 'ARR ₹' + this.fmtMoney(m.arr)
      }
    ];
  });

  readonly chart = computed(() => {
    const s = this.metrics()?.apiSeriesMs ?? [];
    if (s.length < 2) return null;
    const max = Math.max(...s, 1);
    const n = s.length;
    const pts = s.map((v, i) => ({
      x: (i / (n - 1)) * 800,
      y: 190 - (v / max) * 170
    }));
    const line = pts.map((p, i) => (i === 0 ? 'M' : 'L') + p.x.toFixed(1) + ' ' + p.y.toFixed(1)).join(' ');
    const area = `${line} L800 200 L0 200 Z`;
    return { line, area, pts };
  });

  readonly filteredLogs = computed(() => this.logs());

  // ── Actions ────────────────────────────────────────────
  setLogFilter(f: string): void {
    this.activeLogFilter.set(f);
    this.refreshLogs();
  }

  toggleLogsViewer(): void { this.showLogsViewer.update(v => !v); }
  toggleRegionPanel(): void { this.showRegionPanel.update(v => !v); }
  toggleScalingPanel(): void { this.showScalingPanel.update(v => !v); }

  dismissAlert(id: string): void {
    this.metrics.update(m => m ? { ...m, alerts: m.alerts.filter(a => a.id !== id) } : m);
  }

  toggleMaintenance(): void {
    const m = this.metrics();
    if (!m) return;
    const next = !m.maintenanceMode;
    if (!confirm(`${next ? 'Enable' : 'Disable'} maintenance mode?`)) return;
    this.service.setMaintenance(next).subscribe({
      next: () => this.refresh(true),
      error: e => alert(e?.error?.message ?? 'Failed to toggle maintenance mode')
    });
  }

  exportLogs(): void {
    const rows = this.logs().map(l =>
      `${l.time},${l.level},${l.service},"${(l.message ?? '').replace(/"/g, '""')}"`
    );
    const csv = ['Time,Level,Service,Message', ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-logs-${new Date().toISOString().substring(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // ── Helpers ────────────────────────────────────────────
  getLogLevelClass(level: string): string {
    const map: Record<string, string> = {
      ERROR: 'log-error', WARN: 'log-warn', INFO: 'log-info', DEBUG: 'log-debug'
    };
    return map[level?.toUpperCase()] ?? '';
  }

  badgeClass(level: string): string {
    const l = (level ?? '').toLowerCase();
    if (l === 'error') return 'badge-error';
    if (l === 'warn') return 'badge-warn';
    if (l === 'debug') return 'badge-debug';
    return 'badge-info';
  }

  serviceDotClass(status: string): string {
    return status === 'success' ? 'dot-success' : status === 'warning' ? 'dot-warning' : 'dot-error';
  }

  private uptimeText(ms: number): string {
    const totalMin = Math.floor(ms / 60000);
    const d = Math.floor(totalMin / 1440);
    const h = Math.floor((totalMin % 1440) / 60);
    const min = totalMin % 60;
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${min}m`;
    return `${min}m`;
  }

  private fmtInt(n: number): string { return Math.round(n).toLocaleString('en-IN'); }
  private fmtMoney(n: number): string {
    if (n >= 100000) return (n / 100000).toFixed(2) + 'L';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return Math.round(n).toString();
  }
  private round0(n: number): string { return Math.round(n).toString(); }
  private round1(n: number): number { return Math.round(n * 10) / 10; }
  private round2(n: number): number { return Math.round(n * 100) / 100; }
}
