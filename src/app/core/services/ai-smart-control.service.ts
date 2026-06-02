import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { adminApi } from './api-base';
import {
  AiOverview,
  Anomaly,
  ChurnPrediction,
  RevenueForecast,
  RiskAlert,
} from '../../features/ai-smart-control/ai-smart-control.model';

@Injectable({ providedIn: 'root' })
export class AiSmartControlService {
  private http = inject(HttpClient);

  getOverview(): Observable<AiOverview> {
    return this.http.get<AiOverview>(adminApi('/ai/overview'));
  }

  getChurn(): Observable<ChurnPrediction[]> {
    return this.http.get<ChurnPrediction[]>(adminApi('/ai/churn'));
  }

  getRevenueForecast(): Observable<RevenueForecast> {
    return this.http.get<RevenueForecast>(adminApi('/ai/revenue-forecast'));
  }

  getAnomalies(): Observable<Anomaly[]> {
    return this.http.get<Anomaly[]>(adminApi('/ai/anomalies'));
  }

  getRiskAlerts(): Observable<RiskAlert[]> {
    return this.http.get<RiskAlert[]>(adminApi('/ai/risk-alerts'));
  }

  acknowledgeAnomaly(id: string): Observable<void> {
    return this.http.post<void>(adminApi('/ai/anomalies/acknowledge'), { id });
  }

  resolveAlert(id: string): Observable<void> {
    return this.http.post<void>(adminApi('/ai/risk-alerts/resolve'), { id });
  }
}
