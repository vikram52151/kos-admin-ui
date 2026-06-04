import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AdminAuthService } from '../core/auth/admin-auth.service';

interface NavItem {
  label: string;
  route: string;
  icon: string;          // SVG path data (24x24 viewBox, stroke)
  superAdminOnly?: boolean;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const COLLAPSE_KEY = 'admin.sidebar.collapsed';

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
  readonly collapsed = signal(this.readCollapsed());
  readonly mobileOpen = signal(false);
  readonly isMobile = signal(false);
  readonly currentUrl = signal(this.router.url);
  readonly year = new Date().getFullYear();

  readonly groups: NavGroup[] = [
    {
      heading: 'Overview',
      items: [
        { label: 'Dashboard', route: '/dashboard', icon: 'M3 3h7v9H3z M14 3h7v5h-7z M14 12h7v9h-7z M3 16h7v5H3z' }
      ]
    },
    {
      heading: 'Users & Access',
      items: [
        { label: 'User & Tenant Mgmt', route: '/user-tenant-management', icon: 'M3 21h18 M5 21V7l8-4v18 M19 21V11l-6-4' },
        { label: 'RBAC', route: '/rbac', superAdminOnly: true, icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z M9 12l2 2 4-4' },
        { label: 'Admin Users', route: '/admin-users', superAdminOnly: true, icon: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-3.87 M16 3.13a4 4 0 0 1 0 7.75' }
      ]
    },
    {
      heading: 'Billing & Product',
      items: [
        { label: 'Subscription & Revenue', route: '/subscription-revenue', icon: 'M12 1v22 M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6' },
        { label: 'Products & Features', route: '/product-feature', icon: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z M3.27 6.96 12 12.01l8.73-5.05 M12 22.08V12' }
      ]
    },
    {
      heading: 'HR',
      items: [
        { label: 'Employees', route: '/employees', icon: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2 M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8' },
        { label: 'Leaves', route: '/leaves', icon: 'M3 4h18v18H3z M16 2v4 M8 2v4 M3 10h18' },
        { label: 'Payroll', route: '/payroll', icon: 'M21 12V7H5a2 2 0 0 1 0-4h14v4 M3 5v14a2 2 0 0 0 2 2h16v-5 M18 12a2 2 0 0 0 0 4h4v-4z' }
      ]
    },
    {
      heading: 'Security & System',
      items: [
        { label: 'Security', route: '/security-compliance', superAdminOnly: true, icon: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z' },
        { label: 'Configuration', route: '/configuration', superAdminOnly: true, icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z' },
        { label: 'AI Control', route: '/ai-smart-control', icon: 'M4 4h16v16H4z M9 9h6v6H9z M9 1v3 M15 1v3 M9 20v3 M15 20v3 M20 9h3 M20 14h3 M1 9h3 M1 14h3' },
        { label: 'Notifications', route: '/notifications', icon: 'M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9 M13.73 21a2 2 0 0 1-3.46 0' },
        { label: 'Audit', route: '/audit', icon: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z M14 2v6h6 M16 13H8 M16 17H8 M10 9H8' }
      ]
    }
  ];

  /** Groups with super-admin-only items filtered out for non-super users; empty groups dropped. */
  readonly visibleGroups = computed<NavGroup[]>(() => {
    const isSuper = this.auth.user()?.role === 'SUPER_ADMIN';
    return this.groups
      .map(g => ({ heading: g.heading, items: g.items.filter(i => !i.superAdminOnly || isSuper) }))
      .filter(g => g.items.length > 0);
  });

  /** Title for the slim topbar, derived from the active route. */
  readonly pageTitle = computed(() => {
    const url = this.currentUrl().split('?')[0];
    for (const g of this.groups) {
      const match = g.items.find(i => url.startsWith(i.route));
      if (match) return match.label;
    }
    if (url.startsWith('/change-password')) return 'Change password';
    return 'Admin';
  });

  readonly initials = computed(() => {
    const u = this.auth.user();
    const src = (u?.name || u?.email || '?').trim();
    const parts = src.split(/[\s@.]+/).filter(Boolean);
    const a = parts[0]?.[0] ?? '?';
    const b = parts.length > 1 ? parts[1][0] : '';
    return (a + b).toUpperCase();
  });

  constructor() {
    // Track the active URL for the page title + active-link state.
    this.router.events
      .pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd))
      .subscribe(e => {
        this.currentUrl.set(e.urlAfterRedirects);
        this.mobileOpen.set(false); // close the drawer after navigating on mobile
      });

    // Responsive: switch between desktop rail and mobile drawer.
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(max-width: 1024px)');
      this.isMobile.set(mq.matches);
      mq.addEventListener('change', ev => this.isMobile.set(ev.matches));
    }
  }

  toggleSidebar() {
    if (this.isMobile()) {
      this.mobileOpen.update(v => !v);
    } else {
      this.collapsed.update(v => {
        const next = !v;
        this.writeCollapsed(next);
        return next;
      });
    }
  }

  closeMobile() {
    this.mobileOpen.set(false);
  }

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

  private readCollapsed(): boolean {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private writeCollapsed(value: boolean) {
    try {
      localStorage.setItem(COLLAPSE_KEY, value ? '1' : '0');
    } catch {
      /* ignore storage failures (private mode, SSR) */
    }
  }
}
