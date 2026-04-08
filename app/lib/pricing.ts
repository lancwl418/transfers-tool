export interface QtyTier {
  min: number;
  max: number; // Infinity for last tier
  discount: number; // 0.0–1.0
}

export interface PricingConfig {
  ratePerSqIn: number;
  qtyTiersEnabled: boolean;
  qtyTiers: QtyTier[];
}

export const DEFAULT_CONFIG: PricingConfig = {
  ratePerSqIn: 0.02,
  qtyTiersEnabled: false,
  qtyTiers: [
    { min: 1, max: 14, discount: 0 },
    { min: 15, max: 49, discount: 0.2 },
    { min: 50, max: 99, discount: 0.3 },
    { min: 100, max: 249, discount: 0.4 },
    { min: 250, max: Infinity, discount: 0.5 },
  ],
};

export function calcSqIn(widthIn: number, heightIn: number): number {
  return Math.round(widthIn * heightIn * 100) / 100;
}

export function getBaseUnitPrice(sqIn: number, config: PricingConfig): number {
  return Math.round(sqIn * config.ratePerSqIn * 100) / 100;
}

export function getActiveTier(qty: number, tiers: QtyTier[]): QtyTier | null {
  for (const tier of tiers) {
    const max = tier.max === null ? Infinity : tier.max;
    if (qty >= tier.min && qty <= max) {
      return tier;
    }
  }
  return null;
}

export function getFinalUnitPrice(
  sqIn: number,
  totalQty: number,
  config: PricingConfig,
): number {
  const base = getBaseUnitPrice(sqIn, config);
  if (!config.qtyTiersEnabled) return base;
  const tier = getActiveTier(totalQty, config.qtyTiers);
  if (!tier) return base;
  return Math.round(base * (1 - tier.discount) * 100) / 100;
}

export function getNextTierBreak(
  qty: number,
  tiers: QtyTier[],
): { needed: number; nextDiscount: number } | null {
  const sorted = [...tiers].sort((a, b) => a.min - b.min);
  for (const tier of sorted) {
    if (tier.min > qty) {
      return { needed: tier.min - qty, nextDiscount: tier.discount };
    }
  }
  return null;
}
