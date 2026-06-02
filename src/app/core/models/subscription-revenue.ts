// Models for the Subscription & Revenue section.
// Mirror the backend DTOs in com.kos.adminapi.{revenue,promo,refund,tax,regional,payment}.

export interface RevenuePlanDistribution {
  name: string;
  count: number;
  mrr: number;
}

export interface MrrTrendPoint {
  month: string;
  value: number;
}

export interface RevenueMetrics {
  mrr: number | null;
  arr: number | null;
  activeSubscriptions: number | null;
  newSubscriptionsThisMonth: number | null;
  churnRate: number | null;             // null => N/A
  arpu: number | null;
  paymentFailures: number | null;       // null => N/A
  mrrTrend: MrrTrendPoint[];
  planDistribution: RevenuePlanDistribution[];
}

export type PromoType = 'percent' | 'flat';
export type PromoStatus = 'active' | 'expired' | 'exhausted';

export interface PromoCode {
  id: number;
  code: string;
  type: PromoType;
  value: number;
  usedCount: number;
  maxUses: number;
  expiryDate: string | null;
  status: PromoStatus;
  applicablePlans: string[];
}

export interface CreatePromoCodeRequest {
  code: string;
  type: PromoType;
  value: number;
  maxUses: number;
  expiryDate?: string | null;
  applicablePlans: string[];
}

export type PaymentStatus = 'success' | 'failed' | 'refunded' | 'pending';

export interface PaymentLog {
  id: number;
  invoiceId: string;
  tenantId: string | null;
  tenantName: string | null;
  planName: string | null;
  amount: number;
  status: PaymentStatus;
  date: string | null;
}

export type RefundStatus = 'pending' | 'approved' | 'rejected';

export interface RefundRequest {
  id: number;
  orderId: number | null;
  invoiceId: string | null;
  tenantId: string | null;
  tenantName: string | null;
  planName: string | null;
  amount: number;
  reason: string | null;
  status: RefundStatus;
  requestDate: string | null;
  decidedAt: string | null;
  decidedBy: string | null;
}

export interface CreateRefundRequest {
  orderId: number;
  reason?: string;
}

export interface TaxConfig {
  id: number;
  region: string;
  taxName: string;
  rate: number;
  active: boolean;
  registrationNo: string | null;
}

export interface SaveTaxConfigRequest {
  region: string;
  taxName: string;
  rate: number;
  active?: boolean;
  registrationNo?: string | null;
}

export interface RegionalPrice {
  id: number;
  planId: number;
  planName: string | null;
  region: string;
  currency: string;
  price: number;
}

export interface SaveRegionalPriceRequest {
  planId: number;
  region: string;
  currency: string;
  price: number;
}
