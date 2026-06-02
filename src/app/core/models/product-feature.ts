// Shared response/request contracts for the Product & Feature Control feature.

export type ProductStatus = 'active' | 'inactive' | 'archived';
export type PricingType = 'fixed' | 'dynamic' | 'tiered';
export type RolloutStage = 'draft' | 'rolling' | 'full' | 'paused';
export type AbStatus = 'running' | 'paused' | 'completed';

export interface ProductFeatureSummary {
  totalProducts: number;
  activeProducts: number;
  totalFlags: number;
  enabledFlags: number;
  abTests: number;
  runningAbTests: number;
  rollingOut: number;
  lowStockItems: number;
  dynamicPrices: number;
}

export interface Product {
  id: number;
  name: string;
  description: string | null;
  category: string;
  status: ProductStatus;
  price: number;
  pricingType: PricingType;
  stock: number;
  lowStockThreshold: number;
  assignedPlans: string[];
  createdAt: string | null;
}

export interface ProductRequest {
  name: string;
  description: string | null;
  category: string;
  status: ProductStatus;
  price: number;
  pricingType: PricingType;
  stock: number;
  lowStockThreshold: number;
  assignedPlans: string[];
}

export interface PricingRule {
  id: number;
  product: string;
  rule: string;
  basePrice: number;
  maxPrice: number;
  currentPrice: number;
  trigger: string | null;
  active: boolean;
}

export interface PricingRuleRequest {
  product: string;
  rule: string;
  basePrice: number;
  maxPrice: number;
  currentPrice: number;
  trigger: string | null;
  active: boolean;
}

export interface FeatureFlag {
  id: number;
  key: string;
  name: string;
  description: string | null;
  enabled: boolean;
  visibleToPlans: string[];
  category: string;
  lastModified: string | null;
}

export interface FeatureFlagRequest {
  key: string;
  name: string;
  description: string | null;
  enabled: boolean;
  visibleToPlans: string[];
  category: string;
}

export interface AbTest {
  id: number;
  name: string;
  hypothesis: string | null;
  variantA: string | null;
  variantB: string | null;
  splitPct: number;
  status: AbStatus;
  startedAt: string | null;
  conversionA: number;
  conversionB: number;
  participantCount: number;
}

export interface AbTestRequest {
  name: string;
  hypothesis: string | null;
  variantA: string | null;
  variantB: string | null;
  splitPct: number;
  status: AbStatus;
  startedAt: string | null;
  conversionA: number;
  conversionB: number;
  participantCount: number;
}

export interface Rollout {
  id: number;
  featureName: string;
  description: string | null;
  stage: RolloutStage;
  rolloutPct: number;
  targetPlans: string[];
  affectedTenants: number;
  affectedTenantsComputed: boolean;
  startedAt: string | null;
  completedAt: string | null;
}

export interface RolloutRequest {
  featureName: string;
  description: string | null;
  stage: RolloutStage;
  rolloutPct: number;
  targetPlans: string[];
  startedAt: string | null;
}
