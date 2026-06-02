import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NotificationsService } from '../../core/services/notifications.service';
import {
  AudienceCount,
  MaintenanceSeverity,
  NotificationAnalytics,
  NotificationItem,
  NotificationType,
  NotificationUrgency,
} from '../../core/models/notification';
import { AdminAuthService } from '../../core/auth/admin-auth.service';

type Tab = 'compose' | 'history' | 'analytics' | 'maintenance';

@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './notifications.component.html',
  styleUrls: ['./notifications.component.scss'],
})
export class NotificationsComponent {
  private service = inject(NotificationsService);
  private authService = inject(AdminAuthService);

  activeTab = signal<Tab>('compose');

  // Data signals (real backend data)
  history = signal<NotificationItem[]>([]);
  audiences = signal<AudienceCount[]>([]);
  analytics = signal<NotificationAnalytics | null>(null);

  // UI state
  loading = signal(true);
  error = signal<string | null>(null);
  actionInProgress = signal(false);
  actionMessage = signal<string | null>(null);

  // Compose form
  composeType = signal<NotificationType>('broadcast');
  composeTitle = signal('');
  composeMessage = signal('');
  composeAudience = signal('all');
  composeUrgency = signal<NotificationUrgency>('normal');
  composeSchedule = signal('');

  // Maintenance alert form
  maintenanceTitle = signal('');
  maintenanceMessage = signal('');
  maintenanceStart = signal('');
  maintenanceEnd = signal('');
  maintenanceSeverity = signal<MaintenanceSeverity>('warning');

  // Permissions — writes gated to SUPER_ADMIN + SUPPORT_ADMIN; reads open to all admins.
  canManage = computed(() => {
    const role = this.authService.user()?.role;
    return role === 'SUPER_ADMIN' || role === 'SUPPORT_ADMIN';
  });

  // Real summary values derived from analytics aggregates.
  totalSent = computed(() => this.analytics()?.totalSent ?? 0);
  totalScheduled = computed(() => this.analytics()?.totalScheduled ?? 0);
  totalNotifications = computed(() => this.analytics()?.total ?? 0);
  totalFailed = computed(() => this.analytics()?.totalFailed ?? 0);

  selectedAudienceCount = computed(() => {
    const a = this.audiences().find((x) => x.value === this.composeAudience());
    return a ? a.count : 0;
  });

  // Max per-type count for proportional bar widths in Analytics (real counts).
  maxTypeCount = computed(() => {
    const list = this.analytics()?.byType ?? [];
    return list.reduce((max, t) => Math.max(max, t.count), 0);
  });

  constructor() {
    this.loadData();
  }

  loadData() {
    this.loading.set(true);
    this.error.set(null);

    this.service.getAnalytics().subscribe({
      next: (data) => {
        this.analytics.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load notification analytics', err);
        this.error.set('Failed to load notification data');
        this.loading.set(false);
      },
    });

    this.service.getHistory(0, 50).subscribe({
      next: (data) => this.history.set(data.items),
      error: (err) => console.error('Failed to load notification history', err),
    });

    this.service.getAudiences().subscribe({
      next: (data) => this.audiences.set(data),
      error: (err) => console.error('Failed to load audiences', err),
    });
  }

  setTab(tab: Tab) {
    this.activeTab.set(tab);
  }

  selectAudience(value: string) {
    this.composeAudience.set(value);
  }

  barWidth(count: number): number {
    const max = this.maxTypeCount();
    if (max <= 0) return 0;
    return Math.round((count / max) * 100);
  }

  clearCompose() {
    this.composeTitle.set('');
    this.composeMessage.set('');
  }

  submitCompose() {
    if (!this.canManage()) return;
    if (!this.composeTitle().trim() || !this.composeMessage().trim()) {
      this.actionMessage.set('Title and message are required.');
      return;
    }
    this.actionInProgress.set(true);
    this.actionMessage.set(null);
    const schedule = this.composeSchedule().trim();
    this.service
      .create({
        type: this.composeType(),
        title: this.composeTitle(),
        message: this.composeMessage(),
        audience: this.composeAudience(),
        urgency: this.composeUrgency(),
        scheduledAt: schedule ? schedule : null,
      })
      .subscribe({
        next: (created) => {
          this.actionInProgress.set(false);
          this.actionMessage.set(
            created.status === 'scheduled'
              ? 'Notification recorded as scheduled.'
              : 'Notification recorded (no external delivery provider).'
          );
          this.composeTitle.set('');
          this.composeMessage.set('');
          this.composeSchedule.set('');
          this.loadData();
          this.activeTab.set('history');
        },
        error: (err) => {
          console.error('Failed to create notification', err);
          this.actionInProgress.set(false);
          this.actionMessage.set('Failed to record notification.');
        },
      });
  }

  submitMaintenance() {
    if (!this.canManage()) return;
    if (!this.maintenanceTitle().trim() || !this.maintenanceMessage().trim()) {
      this.actionMessage.set('Alert title and message are required.');
      return;
    }
    this.actionInProgress.set(true);
    this.actionMessage.set(null);
    this.service
      .createMaintenanceAlert({
        title: this.maintenanceTitle(),
        message: this.maintenanceMessage(),
        startTime: this.maintenanceStart().trim() || null,
        endTime: this.maintenanceEnd().trim() || null,
        severity: this.maintenanceSeverity(),
      })
      .subscribe({
        next: () => {
          this.actionInProgress.set(false);
          this.actionMessage.set(
            'Maintenance alert recorded and platform maintenance mode enabled.'
          );
          this.loadData();
        },
        error: (err) => {
          console.error('Failed to activate maintenance alert', err);
          this.actionInProgress.set(false);
          this.actionMessage.set('Failed to activate maintenance alert.');
        },
      });
  }
}
