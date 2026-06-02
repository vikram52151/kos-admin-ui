// AI Smart Control — response models (mirror backend AiControlDtos).
// Transparent heuristic engine over real KOS data — NOT machine learning.

export interface ChurnPrediction {
  tenantId: number;
  tenantName: string;
  plan: string;
  status: string;
  churnProbability: number;     // 0-100
  riskLevel: 'low' | 'medium' | 'high';
  daysToRenewal: number | null;
  recentOrders: number;
  priorOrders: number;
  orderDropPct: number;
  triggerFactors: string[];
}

export interface RevenuePoint {
  month: string;                // yyyy-MM
  actual: number | null;        // null for projected months
  predicted: number;
}

export interface RevenueForecast {
  series: RevenuePoint[];
  slopePerMonth: number;
  monthlyGrowthPct: number;
  nextMonthForecast: number;
  quarterForecastTotal: number;
  method: string;
}

export interface Anomaly {
  id: string;
  type: string;
  tenantId: number;
  tenant: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  detectedAt: string;
  status: 'open' | 'acknowledged' | 'resolved';
  metric: string;
  deviation: string;
}

export interface RiskAlert {
  id: string;
  title: string;
  category: string;
  description: string;
  affectedTenants: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  detectedAt: string;
  status: 'active' | 'monitoring' | 'resolved';
}

export interface AiOverview {
  anomaliesDetected: number;
  anomaliesCritical: number;
  churnRiskTenants: number;
  churnHighRisk: number;
  mrrForecastNextMonth: number;
  mrrForecastGrowthPct: number;
  activeRiskAlerts: number;
  highSeverityAlerts: number;
  modelAccuracyAvailable: boolean;  // always false — heuristic engine
  engineType: string;               // "heuristic"
}
