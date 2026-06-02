import { DatePipe, TitleCasePipe, UpperCasePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminAuthService } from '../../core/auth/admin-auth.service';
import { AuditLogResponse } from '../../core/models/audit';
import { Page } from '../../core/models/page';
import {
  CreateRoleRequest,
  RbacPermission,
  RbacRole,
  UpdateRoleRequest
} from '../../core/models/rbac';
import { AuditService } from '../../core/services/audit.service';
import { RbacService } from '../../core/services/rbac.service';

type TabKey = 'roles' | 'permissions' | 'access' | 'audit';

interface RoleForm {
  name: string;
  description: string;
  color: string;
  permissions: string[];
}

@Component({
  selector: 'app-rbac',
  imports: [FormsModule, DatePipe, TitleCasePipe, UpperCasePipe],
  templateUrl: './rbac.component.html',
  styleUrl: './rbac.component.scss'
})
export class RbacComponent implements OnInit {
  private readonly rbac = inject(RbacService);
  private readonly auditService = inject(AuditService);
  readonly auth = inject(AdminAuthService);

  readonly today = new Date();

  readonly tabs: { key: TabKey; label: string }[] = [
    { key: 'roles', label: 'Roles' },
    { key: 'permissions', label: 'Permission Matrix' },
    { key: 'access', label: 'Granular Access' },
    { key: 'audit', label: 'Audit Log' }
  ];
  readonly activeTab = signal<TabKey>('roles');

  // ── Data ────────────────────────────────────────────────
  readonly roles = signal<RbacRole[]>([]);
  readonly permissions = signal<RbacPermission[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly saving = signal(false);

  // ── Selections ──────────────────────────────────────────
  readonly selectedRoleId = signal<number | null>(null);
  readonly accessRoleId = signal<number | null>(null);
  readonly activePermCategory = signal<string>('All');

  // ── Role modal ──────────────────────────────────────────
  readonly showRoleModal = signal(false);
  readonly editingRole = signal<RbacRole | null>(null);
  roleForm: RoleForm = { name: '', description: '', color: '#2563EB', permissions: [] };

  // ── Audit ───────────────────────────────────────────────
  readonly auditPage = signal<Page<AuditLogResponse> | null>(null);
  readonly auditLoading = signal(false);
  readonly auditTargetFilter = signal<string>('all');
  readonly auditFilterOptions = [
    { value: 'all', label: 'All RBAC Events' },
    { value: 'AdminRole', label: 'Role Changes' },
    { value: 'AdminUser', label: 'Assignments' }
  ];

  readonly isSuperAdmin = computed(() => this.auth.user()?.role === 'SUPER_ADMIN');

  // ── Derived ─────────────────────────────────────────────
  readonly categories = computed(() => {
    const set = new Set<string>();
    for (const p of this.permissions()) set.add(p.category);
    return Array.from(set);
  });

  readonly allPermCategories = computed(() => ['All', ...this.categories()]);

  readonly filteredPermissions = computed(() => {
    const cat = this.activePermCategory();
    const perms = this.permissions();
    return cat === 'All' ? perms : perms.filter(p => p.category === cat);
  });

  readonly selectedRole = computed(() =>
    this.roles().find(r => r.id === this.selectedRoleId()) ?? null);

  readonly accessRole = computed(() =>
    this.roles().find(r => r.id === this.accessRoleId()) ?? null);

  readonly totalPermCount = computed(() => this.permissions().length);

  readonly systemRoleCount = computed(() => this.roles().filter(r => r.system).length);

  readonly stats = computed(() => {
    const roles = this.roles();
    const totalUsers = roles.reduce((sum, r) => sum + r.userCount, 0);
    return [
      { label: 'Total Roles', value: String(roles.length), sub: `${this.systemRoleCount()} system roles` },
      { label: 'Total Permissions', value: String(this.totalPermCount()), sub: `Across ${this.categories().length} modules` },
      { label: 'Role Assignments', value: String(totalUsers), sub: 'Admins with custom roles' },
      { label: 'Custom Roles', value: String(roles.length - this.systemRoleCount()), sub: 'Editable, deletable' }
    ];
  });

  ngOnInit(): void {
    this.load();
  }

  // ── Loading ─────────────────────────────────────────────
  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.rbac.permissions().subscribe({
      next: perms => {
        this.permissions.set(perms);
        this.loadRoles();
      },
      error: e => { this.error.set(this.msg(e, 'Failed to load permissions')); this.loading.set(false); }
    });
  }

  private loadRoles(): void {
    this.rbac.roles().subscribe({
      next: roles => {
        this.roles.set(roles);
        if (roles.length) {
          if (this.selectedRoleId() === null) this.selectedRoleId.set(roles[0].id);
          if (this.accessRoleId() === null) this.accessRoleId.set(roles[0].id);
        }
        this.loading.set(false);
      },
      error: e => { this.error.set(this.msg(e, 'Failed to load roles')); this.loading.set(false); }
    });
  }

  // ── Tabs ────────────────────────────────────────────────
  setTab(t: TabKey): void {
    this.activeTab.set(t);
    if (t === 'audit' && !this.auditPage()) this.loadAudit();
  }

  // ── Permission helpers ──────────────────────────────────
  permsByCategory(cat: string): RbacPermission[] {
    return this.permissions().filter(p => p.category === cat);
  }

  hasPermission(role: RbacRole, key: string): boolean {
    return role.permissions.includes(key);
  }

  rolePermsForCategory(role: RbacRole, cat: string): RbacPermission[] {
    return this.permsByCategory(cat).filter(p => role.permissions.includes(p.key));
  }

  // ── Role modal ──────────────────────────────────────────
  openCreate(): void {
    if (!this.isSuperAdmin()) return;
    this.editingRole.set(null);
    this.roleForm = { name: '', description: '', color: '#2563EB', permissions: [] };
    this.activePermCategory.set('All');
    this.showRoleModal.set(true);
  }

  openEdit(role: RbacRole): void {
    if (!this.isSuperAdmin() || role.system) return;
    this.editingRole.set(role);
    this.roleForm = {
      name: role.name,
      description: role.description ?? '',
      color: role.color,
      permissions: [...role.permissions]
    };
    this.activePermCategory.set('All');
    this.showRoleModal.set(true);
  }

  closeModal(): void {
    this.showRoleModal.set(false);
  }

  toggleModalPerm(key: string): void {
    const i = this.roleForm.permissions.indexOf(key);
    if (i === -1) this.roleForm.permissions = [...this.roleForm.permissions, key];
    else this.roleForm.permissions = this.roleForm.permissions.filter(k => k !== key);
  }

  isModalPermSelected(key: string): boolean {
    return this.roleForm.permissions.includes(key);
  }

  saveRole(): void {
    if (!this.roleForm.name.trim() || this.saving()) return;
    this.saving.set(true);
    const editing = this.editingRole();
    if (editing) {
      const body: UpdateRoleRequest = {
        name: this.roleForm.name.trim(),
        description: this.roleForm.description,
        color: this.roleForm.color,
        permissions: this.roleForm.permissions
      };
      this.rbac.updateRole(editing.id, body).subscribe({
        next: () => this.afterSave(),
        error: e => this.failSave(e)
      });
    } else {
      const body: CreateRoleRequest = {
        name: this.roleForm.name.trim(),
        description: this.roleForm.description,
        color: this.roleForm.color,
        permissions: this.roleForm.permissions
      };
      this.rbac.createRole(body).subscribe({
        next: () => this.afterSave(),
        error: e => this.failSave(e)
      });
    }
  }

  private afterSave(): void {
    this.saving.set(false);
    this.showRoleModal.set(false);
    this.loadRoles();
  }

  private failSave(e: unknown): void {
    this.saving.set(false);
    alert(this.msg(e, 'Failed to save role'));
  }

  deleteRole(role: RbacRole): void {
    if (!this.isSuperAdmin() || role.system) return;
    if (!confirm(`Delete role "${role.name}"? This cannot be undone.`)) return;
    this.rbac.deleteRole(role.id).subscribe({
      next: () => {
        if (this.selectedRoleId() === role.id) this.selectedRoleId.set(null);
        if (this.accessRoleId() === role.id) this.accessRoleId.set(null);
        this.loadRoles();
      },
      error: e => alert(this.msg(e, 'Failed to delete role'))
    });
  }

  // ── Granular access (per-role permission toggle) ────────
  toggleAccessPerm(role: RbacRole, key: string): void {
    if (!this.isSuperAdmin() || role.system || this.saving()) return;
    const next = role.permissions.includes(key)
      ? role.permissions.filter(k => k !== key)
      : [...role.permissions, key];
    this.saving.set(true);
    this.rbac.updateRolePermissions(role.id, { permissions: next }).subscribe({
      next: updated => {
        this.roles.update(list => list.map(r => (r.id === updated.id ? updated : r)));
        this.saving.set(false);
      },
      error: e => { this.saving.set(false); alert(this.msg(e, 'Failed to update permissions')); }
    });
  }

  selectRole(id: number): void { this.selectedRoleId.set(id); }
  selectAccessRole(id: number): void { this.accessRoleId.set(id); }
  setPermCategory(c: string): void { this.activePermCategory.set(c); }

  // ── Audit ───────────────────────────────────────────────
  loadAudit(): void {
    this.auditLoading.set(true);
    const target = this.auditTargetFilter();
    this.auditService.list({
      page: 0,
      size: 50,
      targetType: target === 'all' ? undefined : target
    }).subscribe({
      next: p => {
        // When showing "all" RBAC events, narrow to RBAC-related targets client-side.
        if (target === 'all') {
          const filtered = p.content.filter(
            l => l.targetType === 'AdminRole' || l.targetType === 'AdminUser'
          );
          this.auditPage.set({ ...p, content: filtered });
        } else {
          this.auditPage.set(p);
        }
        this.auditLoading.set(false);
      },
      error: () => { this.auditPage.set(null); this.auditLoading.set(false); }
    });
  }

  setAuditFilter(value: string): void {
    this.auditTargetFilter.set(value);
    this.loadAudit();
  }

  outcomeClass(outcome: string | null): string {
    return outcome === 'SUCCESS' ? 'as-info' : outcome === 'FAILURE' ? 'as-critical' : 'as-warning';
  }

  targetClass(targetType: string | null): string {
    return targetType === 'AdminRole' ? 'at-role' : targetType === 'AdminUser' ? 'at-user' : 'at-system';
  }

  private msg(e: unknown, fallback: string): string {
    const err = e as { error?: { message?: string } };
    return err?.error?.message ?? fallback;
  }
}
