import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminAuthService } from '../core/auth/admin-auth.service';

interface NavItem {
  label: string;
  route: string;
  superAdminOnly?: boolean;
}

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss'
})
export class MainLayoutComponent {
  readonly auth = inject(AdminAuthService);
  private readonly router = inject(Router);

  readonly menuOpen = signal(false);
  readonly year = new Date().getFullYear();

  readonly nav: NavItem[] = [
    { label: 'Dashboard', route: '/dashboard' },
    { label: 'User & Tenant Mgmt', route: '/user-tenant-management' },
    { label: 'Subscription & Revenue', route: '/subscription-revenue' },
    { label: 'RBAC', route: '/rbac', superAdminOnly: true },
    { label: 'Security', route: '/security-compliance', superAdminOnly: true },
    { label: 'Notifications', route: '/notifications' },
    { label: 'Products & Features', route: '/product-feature' },
    { label: 'Configuration', route: '/configuration', superAdminOnly: true },
    { label: 'AI Control', route: '/ai-smart-control' },
    { label: 'Employees', route: '/employees' },
    { label: 'Leaves', route: '/leaves' },
    { label: 'Payroll', route: '/payroll' },
    { label: 'Audit', route: '/audit' },
    { label: 'Admin Users', route: '/admin-users', superAdminOnly: true }
  ];

  readonly visibleNav = computed(() => {
    const isSuper = this.auth.user()?.role === 'SUPER_ADMIN';
    return this.nav.filter(n => !n.superAdminOnly || isSuper);
  });

  readonly initials = computed(() => {
    const u = this.auth.user();
    const src = (u?.name || u?.email || '?').trim();
    const parts = src.split(/[\s@.]+/).filter(Boolean);
    const a = parts[0]?.[0] ?? '?';
    const b = parts.length > 1 ? parts[1][0] : '';
    return (a + b).toUpperCase();
  });

  toggleMenu() {
    this.menuOpen.update(v => !v);
  }

  closeMenu() {
    this.menuOpen.set(false);
  }

  changePassword() {
    this.closeMenu();
    this.router.navigate(['/change-password']);
  }

  logout() {
    this.closeMenu();
    this.auth.logout();
  }
}
