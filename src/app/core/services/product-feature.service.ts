import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { adminApi } from './api-base';
import {
  AbTest,
  AbTestRequest,
  AbStatus,
  FeatureFlag,
  FeatureFlagRequest,
  PricingRule,
  PricingRuleRequest,
  Product,
  ProductFeatureSummary,
  ProductRequest,
  Rollout,
  RolloutRequest
} from '../models/product-feature';

@Injectable({ providedIn: 'root' })
export class ProductFeatureService {
  private readonly http = inject(HttpClient);

  // ── Summary ──
  summary(): Observable<ProductFeatureSummary> {
    return this.http.get<ProductFeatureSummary>(adminApi('/products/summary'));
  }

  // ── Products ──
  products(): Observable<Product[]> {
    return this.http.get<Product[]>(adminApi('/products'));
  }
  lowStock(): Observable<Product[]> {
    return this.http.get<Product[]>(adminApi('/products/low-stock'));
  }
  createProduct(body: ProductRequest): Observable<Product> {
    return this.http.post<Product>(adminApi('/products'), body);
  }
  updateProduct(id: number, body: ProductRequest): Observable<Product> {
    return this.http.put<Product>(adminApi(`/products/${id}`), body);
  }
  toggleProductStatus(id: number): Observable<Product> {
    return this.http.post<Product>(adminApi(`/products/${id}/toggle-status`), {});
  }
  deleteProduct(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`/products/${id}`));
  }

  // ── Pricing rules ──
  pricingRules(): Observable<PricingRule[]> {
    return this.http.get<PricingRule[]>(adminApi('/products/pricing-rules'));
  }
  createPricingRule(body: PricingRuleRequest): Observable<PricingRule> {
    return this.http.post<PricingRule>(adminApi('/products/pricing-rules'), body);
  }
  updatePricingRule(id: number, body: PricingRuleRequest): Observable<PricingRule> {
    return this.http.put<PricingRule>(adminApi(`/products/pricing-rules/${id}`), body);
  }
  togglePricingRule(id: number): Observable<PricingRule> {
    return this.http.post<PricingRule>(adminApi(`/products/pricing-rules/${id}/toggle`), {});
  }
  deletePricingRule(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`/products/pricing-rules/${id}`));
  }

  // ── Feature flags ──
  featureFlags(): Observable<FeatureFlag[]> {
    return this.http.get<FeatureFlag[]>(adminApi('/feature-flags'));
  }
  createFlag(body: FeatureFlagRequest): Observable<FeatureFlag> {
    return this.http.post<FeatureFlag>(adminApi('/feature-flags'), body);
  }
  updateFlag(id: number, body: FeatureFlagRequest): Observable<FeatureFlag> {
    return this.http.put<FeatureFlag>(adminApi(`/feature-flags/${id}`), body);
  }
  toggleFlag(id: number): Observable<FeatureFlag> {
    return this.http.post<FeatureFlag>(adminApi(`/feature-flags/${id}/toggle`), {});
  }
  updateVisibility(id: number, visibleToPlans: string[]): Observable<FeatureFlag> {
    return this.http.put<FeatureFlag>(adminApi(`/feature-flags/${id}/visibility`), { visibleToPlans });
  }
  deleteFlag(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`/feature-flags/${id}`));
  }

  // ── A/B tests ──
  abTests(): Observable<AbTest[]> {
    return this.http.get<AbTest[]>(adminApi('/ab-tests'));
  }
  createAbTest(body: AbTestRequest): Observable<AbTest> {
    return this.http.post<AbTest>(adminApi('/ab-tests'), body);
  }
  updateAbTest(id: number, body: AbTestRequest): Observable<AbTest> {
    return this.http.put<AbTest>(adminApi(`/ab-tests/${id}`), body);
  }
  changeAbTestStatus(id: number, status: AbStatus): Observable<AbTest> {
    return this.http.post<AbTest>(adminApi(`/ab-tests/${id}/status`), { status });
  }
  deleteAbTest(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`/ab-tests/${id}`));
  }

  // ── Rollouts ──
  rollouts(): Observable<Rollout[]> {
    return this.http.get<Rollout[]>(adminApi('/rollouts'));
  }
  createRollout(body: RolloutRequest): Observable<Rollout> {
    return this.http.post<Rollout>(adminApi('/rollouts'), body);
  }
  updateRollout(id: number, body: RolloutRequest): Observable<Rollout> {
    return this.http.put<Rollout>(adminApi(`/rollouts/${id}`), body);
  }
  increaseRollout(id: number, step: number): Observable<Rollout> {
    return this.http.post<Rollout>(adminApi(`/rollouts/${id}/increase?step=${step}`), {});
  }
  pauseRollout(id: number): Observable<Rollout> {
    return this.http.post<Rollout>(adminApi(`/rollouts/${id}/pause`), {});
  }
  deleteRollout(id: number): Observable<void> {
    return this.http.delete<void>(adminApi(`/rollouts/${id}`));
  }
}
