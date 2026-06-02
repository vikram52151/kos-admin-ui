export type ServiceLevel = 'success' | 'warning' | 'error';
export type AlertLevel = 'critical' | 'warning' | 'info';

export interface ServiceStatusDto {
  name: string;
  status: ServiceLevel;
  latency: string;
  detail: string;
}

export interface AlertDto {
  id: string;
  level: AlertLevel;
  title: string;
  message: string;
  timestamp: string;
}

export interface SystemMetricsResponse {
  activeUsers: number;
  uptimeMillis: number;
  cpuLoadPercent: number;       // -1 when the platform can't report process CPU
  memoryUsedPercent: number;
  memoryUsedMb: number;
  memoryMaxMb: number;
  dbActiveConnections: number;
  dbIdleConnections: number;
  dbTotalConnections: number;
  dbMaxPoolSize: number;
  apiAvgMs: number;
  apiPeakMs: number;
  apiP99Ms: number;
  errorRatePercent: number;
  requestCount: number;
  monthlyRevenue: number;
  mrr: number;
  arr: number;
  apiSeriesMs: number[];
  maintenanceMode: boolean;
  services: ServiceStatusDto[];
  alerts: AlertDto[];
  generatedAt: string;
}

export interface LogEntryResponse {
  time: string;
  level: string;
  service: string;
  message: string;
}
