import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule, DatePipe, TitleCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SecurityService } from '../../core/services/security.service';
import { AuditService } from '../../core/services/audit.service';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import {
  SecurityStatCard,
  IpRule,
  ApiKey,
  CreatedApiKey,
  GdprRequest,
  EncryptionFact,
  LoginActivity,
} from '../../core/models/security';
import { AuditLogResponse } from '../../core/models/audit';

type TabId = 'overview' | 'audit' | 'ip' | 'sessions' | 'apikeys' | 'gdpr' | 'encryption';

@Component({
  selector: 'app-security-compliance',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, TitleCasePipe],
  templateUrl: './security-compliance.component.html',
  styleUrls: ['./security-compliance.component.scss'],
})
export class SecurityComplianceComponent implements OnInit {
  private svc = inject(SecurityService);
  private auditSvc = inject(AuditService);
  private auth = inject(AdminAuthService);

  // only SUPER_ADMIN may mutate (matches backend @PreAuthorize)
  canManage = computed(() => this.auth.user()?.role === 'SUPER_ADMIN');

  // IP rule summary chips
  whitelistCount = computed(() => this.ipRules().filter((r) => r.type === 'whitelist').length);
  blacklistCount = computed(() => this.ipRules().filter((r) => r.type === 'blacklist').length);

  // scopes offered when generating an API key
  readonly availableScopes = [
    'orders.read',
    'orders.write',
    'menu.read',
    'reports.read',
    'webhooks.write',
    'contacts.read',
  ];

  activeTab = signal<TabId>('overview');

  tabs: { id: TabId; label: string; icon: string }[] = [
    { id: 'overview', label: 'Overview', icon: 'dashboard' },
    { id: 'audit', label: 'Audit Logs', icon: 'history' },
    { id: 'ip', label: 'IP Rules', icon: 'shield' },
    { id: 'sessions', label: 'Sessions', icon: 'devices' },
    { id: 'apikeys', label: 'API Keys', icon: 'key' },
    { id: 'gdpr', label: 'GDPR/Compliance', icon: 'gavel' },
    { id: 'encryption', label: 'Encryption', icon: 'lock' },
  ];

  // --- Overview ---
  stats = signal<SecurityStatCard[]>([]);
  overviewLoading = signal(false);
  overviewError = signal<string | null>(null);

  // --- Audit ---
  auditLogs = signal<AuditLogResponse[]>([]);
  auditLoading = signal(false);
  auditError = signal<string | null>(null);
  auditActor = '';
  auditAction = '';

  // --- IP rules ---
  ipRules = signal<IpRule[]>([]);
  ipLoading = signal(false);
  ipError = signal<string | null>(null);

  // --- Sessions (login activity derived from audit; typically N/A) ---
  loginActivity = signal<LoginActivity[]>([]);
  sessionsAvailable = signal(false);
  sessionsLoading = signal(false);
  sessionsError = signal<string | null>(null);

  // --- API keys ---
  apiKeys = signal<ApiKey[]>([]);
  keysLoading = signal(false);
  keysError = signal<string | null>(null);

  // --- GDPR ---
  gdprRequests = signal<GdprRequest[]>([]);
  gdprLoading = signal(false);
  gdprError = signal<string | null>(null);

  // --- Encryption ---
  encryptionFacts = signal<EncryptionFact[]>([]);
  encLoading = signal(false);
  encError = signal<string | null>(null);

  // --- modal state ---
  showAddIpModal = signal(false);
  showAddKeyModal = signal(false);
  newlyGeneratedKey = signal<string | null>(null);
  busy = signal(false);

  newIp: { ip: string; label: string; type: 'whitelist' | 'blacklist' } = {
    ip: '',
    label: '',
    type: 'blacklist',
  };
  newKey: { name: string; scopes: string[] } = { name: '', scopes: [] };

  ngOnInit(): void {
    this.loadOverview();
  }

  setTab(id: TabId): void {
    this.activeTab.set(id);
    switch (id) {
      case 'overview':
        if (this.stats().length === 0) this.loadOverview();
        break;
      case 'audit':
        if (this.auditLogs().length === 0) this.loadAudit();
        break;
      case 'ip':
        if (this.ipRules().length === 0) this.loadIpRules();
        break;
      case 'sessions':
        this.loadSessions();
        break;
      case 'apikeys':
        if (this.apiKeys().length === 0) this.loadApiKeys();
        break;
      case 'gdpr':
        if (this.gdprRequests().length === 0) this.loadGdpr();
        break;
      case 'encryption':
        if (this.encryptionFacts().length === 0) this.loadEncryption();
        break;
    }
  }

  // ---------- Overview ----------
  loadOverview(): void {
    this.overviewLoading.set(true);
    this.overviewError.set(null);
    this.svc.overview().subscribe({
      next: (o) => {
        this.stats.set(o.stats);
        this.overviewLoading.set(false);
      },
      error: (e) => {
        this.overviewError.set(e?.error?.message ?? 'Failed to load security overview');
        this.overviewLoading.set(false);
      },
    });
  }

  // ---------- Audit ----------
  loadAudit(): void {
    this.auditLoading.set(true);
    this.auditError.set(null);
    this.auditSvc
      .list({
        actor: this.auditActor || undefined,
        action: this.auditAction || undefined,
        page: 0,
        size: 50,
      })
      .subscribe({
        next: (p) => {
          this.auditLogs.set(p.content);
          this.auditLoading.set(false);
        },
        error: (e) => {
          this.auditError.set(e?.error?.message ?? 'Failed to load audit log');
          this.auditLoading.set(false);
        },
      });
  }

  applyAuditFilters(): void {
    this.loadAudit();
  }

  // ---------- IP rules ----------
  loadIpRules(): void {
    this.ipLoading.set(true);
    this.ipError.set(null);
    this.svc.listIpRules().subscribe({
      next: (r) => {
        this.ipRules.set(r);
        this.ipLoading.set(false);
      },
      error: (e) => {
        this.ipError.set(e?.error?.message ?? 'Failed to load IP rules');
        this.ipLoading.set(false);
      },
    });
  }

  openAddIpModal(): void {
    this.newIp = { ip: '', label: '', type: 'blacklist' };
    this.showAddIpModal.set(true);
  }

  closeAddIpModal(): void {
    this.showAddIpModal.set(false);
  }

  addIpRule(): void {
    if (!this.newIp.ip.trim() || this.busy()) return;
    this.busy.set(true);
    this.svc
      .createIpRule({ ip: this.newIp.ip.trim(), label: this.newIp.label.trim(), type: this.newIp.type })
      .subscribe({
        next: (rule) => {
          this.ipRules.update((list) => [rule, ...list]);
          this.busy.set(false);
          this.closeAddIpModal();
        },
        error: (e) => {
          this.ipError.set(e?.error?.message ?? 'Failed to add IP rule');
          this.busy.set(false);
          this.closeAddIpModal();
        },
      });
  }

  toggleIpRule(rule: IpRule): void {
    if (!this.canManage()) return;
    this.svc.toggleIpRule(rule.id).subscribe({
      next: (updated) =>
        this.ipRules.update((list) => list.map((r) => (r.id === updated.id ? updated : r))),
      error: (e) => this.ipError.set(e?.error?.message ?? 'Failed to toggle rule'),
    });
  }

  deleteIpRule(rule: IpRule): void {
    if (!this.canManage()) return;
    this.svc.deleteIpRule(rule.id).subscribe({
      next: () => this.ipRules.update((list) => list.filter((r) => r.id !== rule.id)),
      error: (e) => this.ipError.set(e?.error?.message ?? 'Failed to delete rule'),
    });
  }

  // ---------- Sessions (login activity) ----------
  loadSessions(): void {
    this.sessionsLoading.set(true);
    this.sessionsError.set(null);
    this.svc.loginActivity(25).subscribe({
      next: (res) => {
        this.loginActivity.set(res.items);
        this.sessionsAvailable.set(res.available);
        this.sessionsLoading.set(false);
      },
      error: (e) => {
        this.sessionsError.set(e?.error?.message ?? 'Failed to load login activity');
        this.sessionsLoading.set(false);
      },
    });
  }

  // ---------- API keys ----------
  loadApiKeys(): void {
    this.keysLoading.set(true);
    this.keysError.set(null);
    this.svc.listApiKeys().subscribe({
      next: (k) => {
        this.apiKeys.set(k);
        this.keysLoading.set(false);
      },
      error: (e) => {
        this.keysError.set(e?.error?.message ?? 'Failed to load API keys');
        this.keysLoading.set(false);
      },
    });
  }

  openAddKeyModal(): void {
    this.newKey = { name: '', scopes: [] };
    this.newlyGeneratedKey.set(null);
    this.showAddKeyModal.set(true);
  }

  closeAddKeyModal(): void {
    this.showAddKeyModal.set(false);
    this.newlyGeneratedKey.set(null);
  }

  toggleScope(scope: string): void {
    const idx = this.newKey.scopes.indexOf(scope);
    if (idx >= 0) this.newKey.scopes = this.newKey.scopes.filter((s) => s !== scope);
    else this.newKey.scopes = [...this.newKey.scopes, scope];
  }

  hasScope(scope: string): boolean {
    return this.newKey.scopes.includes(scope);
  }

  createApiKey(): void {
    if (!this.newKey.name.trim() || this.busy()) return;
    this.busy.set(true);
    this.svc.createApiKey({ name: this.newKey.name.trim(), scopes: [...this.newKey.scopes] }).subscribe({
      next: (res: CreatedApiKey) => {
        // raw key shown ONCE; only hash + prefix are stored server-side
        this.newlyGeneratedKey.set(res.rawKey);
        this.apiKeys.update((list) => [res.key, ...list]);
        this.busy.set(false);
      },
      error: (e) => {
        this.keysError.set(e?.error?.message ?? 'Failed to create API key');
        this.busy.set(false);
      },
    });
  }

  revokeApiKey(key: ApiKey): void {
    if (!this.canManage()) return;
    this.svc.revokeApiKey(key.id).subscribe({
      next: (updated) =>
        this.apiKeys.update((list) => list.map((k) => (k.id === updated.id ? updated : k))),
      error: (e) => this.keysError.set(e?.error?.message ?? 'Failed to revoke key'),
    });
  }

  copyKey(): void {
    const k = this.newlyGeneratedKey();
    if (k && navigator?.clipboard) navigator.clipboard.writeText(k).catch(() => {});
  }

  // ---------- GDPR ----------
  loadGdpr(): void {
    this.gdprLoading.set(true);
    this.gdprError.set(null);
    this.svc.listGdprRequests().subscribe({
      next: (g) => {
        this.gdprRequests.set(g);
        this.gdprLoading.set(false);
      },
      error: (e) => {
        this.gdprError.set(e?.error?.message ?? 'Failed to load GDPR requests');
        this.gdprLoading.set(false);
      },
    });
  }

  approveGdpr(req: GdprRequest): void {
    if (!this.canManage()) return;
    this.svc.approveGdpr(req.id).subscribe({
      next: (updated) =>
        this.gdprRequests.update((list) => list.map((g) => (g.id === updated.id ? updated : g))),
      error: (e) => this.gdprError.set(e?.error?.message ?? 'Failed to approve request'),
    });
  }

  rejectGdpr(req: GdprRequest): void {
    if (!this.canManage()) return;
    this.svc.rejectGdpr(req.id).subscribe({
      next: (updated) =>
        this.gdprRequests.update((list) => list.map((g) => (g.id === updated.id ? updated : g))),
      error: (e) => this.gdprError.set(e?.error?.message ?? 'Failed to reject request'),
    });
  }

  // ---------- Encryption ----------
  loadEncryption(): void {
    this.encLoading.set(true);
    this.encError.set(null);
    this.svc.encryption().subscribe({
      next: (f) => {
        this.encryptionFacts.set(f);
        this.encLoading.set(false);
      },
      error: (e) => {
        this.encError.set(e?.error?.message ?? 'Failed to load encryption facts');
        this.encLoading.set(false);
      },
    });
  }

  // ---------- shared helpers ----------
  statusClass(status: string): string {
    switch (status) {
      case 'good':
      case 'success':
      case 'SUCCESS':
      case 'approved':
      case 'completed':
        return 'success';
      case 'warning':
      case 'pending':
        return 'warning';
      case 'critical':
      case 'failed':
      case 'FAILURE':
      case 'rejected':
        return 'danger';
      default:
        return 'muted';
    }
  }
}
