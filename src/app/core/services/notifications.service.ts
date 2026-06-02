import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  AudienceCount,
  CreateNotificationRequest,
  MaintenanceAlertRequest,
  NotificationAnalytics,
  NotificationItem,
  NotificationPage,
} from '../models/notification';
import { adminApi } from './api-base';

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private http = inject(HttpClient);

  getHistory(page = 0, size = 20): Observable<NotificationPage> {
    const params = new HttpParams()
      .set('page', String(page))
      .set('size', String(size));
    return this.http.get<NotificationPage>(adminApi('/notifications'), { params });
  }

  getAudiences(): Observable<AudienceCount[]> {
    return this.http.get<AudienceCount[]>(adminApi('/notifications/audiences'));
  }

  getAnalytics(): Observable<NotificationAnalytics> {
    return this.http.get<NotificationAnalytics>(adminApi('/notifications/analytics'));
  }

  create(req: CreateNotificationRequest): Observable<NotificationItem> {
    return this.http.post<NotificationItem>(adminApi('/notifications'), req);
  }

  createMaintenanceAlert(req: MaintenanceAlertRequest): Observable<NotificationItem> {
    return this.http.post<NotificationItem>(
      adminApi('/notifications/maintenance-alert'),
      req
    );
  }
}
