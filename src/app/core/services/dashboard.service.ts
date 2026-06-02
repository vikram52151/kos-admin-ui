import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { DashboardResponse } from '../models/dashboard';
import { LogEntryResponse, SystemMetricsResponse } from '../models/system-metrics';
import { adminApi } from './api-base';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  overview(): Observable<DashboardResponse> {
    return this.http.get<DashboardResponse>(adminApi('/dashboard'));
  }

  /** Live runtime telemetry (JVM/OS/Hikari/request metrics + revenue + alerts). */
  systemMetrics(): Observable<SystemMetricsResponse> {
    return this.http.get<SystemMetricsResponse>(adminApi('/dashboard/metrics'));
  }

  /** Recent in-memory server logs, optionally filtered by level. */
  logs(level: string): Observable<LogEntryResponse[]> {
    const params = new HttpParams().set('level', level || 'ALL');
    return this.http.get<LogEntryResponse[]>(adminApi('/dashboard/logs'), { params });
  }

  /** Toggle process maintenance mode (SUPER_ADMIN only on the server). */
  setMaintenance(enabled: boolean): Observable<void> {
    return this.http.post<void>(adminApi('/dashboard/maintenance'), { enabled });
  }
}
