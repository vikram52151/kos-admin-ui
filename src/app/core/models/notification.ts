export type NotificationType = 'broadcast' | 'email' | 'push' | 'maintenance';
export type NotificationStatus = 'sent' | 'scheduled' | 'draft' | 'failed';
export type NotificationUrgency = 'normal' | 'high' | 'critical';
export type MaintenanceSeverity = 'info' | 'warning' | 'critical';

export interface NotificationItem {
  id: number;
  type: NotificationType;
  title: string;
  message: string;
  audience: string;
  status: NotificationStatus;
  urgency: string | null;
  recipients: number;
  scheduledAt: string | null;
  sentAt: string | null;
  createdAt: string | null;
  createdByAdminEmail: string | null;
  // Always null from the backend: no delivery provider integrated. Never fabricated.
  openRate: number | null;
  clickRate: number | null;
}

export interface NotificationPage {
  items: NotificationItem[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface AudienceCount {
  value: string;
  label: string;
  count: number;
}

export interface NotificationTypeCount {
  type: string;
  count: number;
}

export interface NotificationAnalytics {
  totalSent: number;
  totalScheduled: number;
  totalDraft: number;
  totalFailed: number;
  total: number;
  byType: NotificationTypeCount[];
  // Honest delivery-metrics gap; always false + an explanatory note.
  deliveryMetricsAvailable: boolean;
  deliveryMetricsNote: string;
}

export interface CreateNotificationRequest {
  type: NotificationType;
  title: string;
  message: string;
  audience: string;
  urgency: NotificationUrgency;
  scheduledAt: string | null;
}

export interface MaintenanceAlertRequest {
  title: string;
  message: string;
  startTime: string | null;
  endTime: string | null;
  severity: MaintenanceSeverity;
}
