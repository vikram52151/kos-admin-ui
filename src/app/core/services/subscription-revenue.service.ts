import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreatePromoCodeRequest,
  CreateRefundRequest,
  PaymentLog,
  PromoCode,
  RefundRequest,
  RegionalPrice,
  RevenueMetrics,
  SaveRegionalPriceRequest,
  SaveTaxConfigRequest,
  TaxConfig
} from '../models/subscription-revenue';
import { adminApi } from './api-base';

/**
 * Wires the Subscription & Revenue page to real admin-api endpoints.
 * Plans/Analytics reuse the existing PlanService/AnalyticsService; this service
 * covers the new revenue/promo/payment/refund/tax/regional endpoints.
 */
@Injectable({ providedIn: 'root' })
export class SubscriptionRevenueService {
  private readonly http = inject(HttpClient);

  // ── Revenue overview (real MRR/ARR/ARPU + trend + distribution) ──────
  revenueMetrics(): Observable<RevenueMetrics> {
    return this.http.get<RevenueMetrics>(adminApi('/revenue/metrics'));
  }

  // ── Payment logs (derived from real KOS orders) ─────────────────────
  payments(limit = 100): Observable<PaymentLog[]> {
    const params = new HttpParams().set('limit', String(limit));
    return this.http.get<PaymentLog[]>(adminApi('/payments'), { params });
  }

  // ── Promo codes ─────────────────────────────────────────────────────
  promoCodes(): Observable<PromoCode[]> {
    return this.http.get<PromoCode[]>(adminApi('/promo-codes'));
  }

  createPromoCode(req: CreatePromoCodeRequest): Observable<PromoCode> {
    return this.http.post<PromoCode>(adminApi('/promo-codes'), req);
  }

  deactivatePromoCode(id: number): Observable<void> {
    return this.http.post<void>(adminApi(`/promo-codes/${id}/deactivate`), {});
  }

  // ── Refunds ─────────────────────────────────────────────────────────
  refunds(): Observable<RefundRequest[]> {
    return this.http.get<RefundRequest[]>(adminApi('/refunds'));
  }

  createRefund(req: CreateRefundRequest): Observable<RefundRequest> {
    return this.http.post<RefundRequest>(adminApi('/refunds'), req);
  }

  approveRefund(id: number): Observable<RefundRequest> {
    return this.http.post<RefundRequest>(adminApi(`/refunds/${id}/approve`), {});
  }

  rejectRefund(id: number): Observable<RefundRequest> {
    return this.http.post<RefundRequest>(adminApi(`/refunds/${id}/reject`), {});
  }

  // ── GST / Tax configs ───────────────────────────────────────────────
  taxConfigs(): Observable<TaxConfig[]> {
    return this.http.get<TaxConfig[]>(adminApi('/tax-configs'));
  }

  saveTaxConfig(req: SaveTaxConfigRequest): Observable<TaxConfig> {
    return this.http.put<TaxConfig>(adminApi('/tax-configs'), req);
  }

  toggleTaxConfig(id: number): Observable<TaxConfig> {
    return this.http.post<TaxConfig>(adminApi(`/tax-configs/${id}/toggle`), {});
  }

  // ── Regional pricing ────────────────────────────────────────────────
  regionalPrices(): Observable<RegionalPrice[]> {
    return this.http.get<RegionalPrice[]>(adminApi('/regional-prices'));
  }

  saveRegionalPrice(req: SaveRegionalPriceRequest): Observable<RegionalPrice> {
    return this.http.put<RegionalPrice>(adminApi('/regional-prices'), req);
  }

  deleteRegionalPrice(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`/regional-prices/${id}`));
  }
}
