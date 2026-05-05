import type { AggregateTotals, MetricSet } from "./types";

const ZERO_METRICS: MetricSet = {
  impressions: 0,
  clicks: 0,
  conversions: 0,
  conversionValue: 0,
  cost: 0,
  ctr: 0,
  cpc: 0,
  cpa: 0,
  roas: 0,
  conversionRate: 0,
};

export function safeDivide(numerator: number, denominator: number): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator <= 0) {
    return 0;
  }
  return numerator / denominator;
}

export function round(value: number, decimals = 4): number {
  if (!Number.isFinite(value)) return 0;
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function metricsFromTotals(totals: AggregateTotals): MetricSet {
  if (
    totals.impressions === 0 &&
    totals.clicks === 0 &&
    totals.conversions === 0 &&
    totals.cost === 0 &&
    totals.conversionValue === 0
  ) {
    return { ...ZERO_METRICS };
  }

  const ctr = safeDivide(totals.clicks, totals.impressions);
  const cpc = safeDivide(totals.cost, totals.clicks);
  const cpa = safeDivide(totals.cost, totals.conversions);
  const roas = safeDivide(totals.conversionValue, totals.cost);
  const conversionRate = safeDivide(totals.conversions, totals.clicks);

  return {
    impressions: totals.impressions,
    clicks: totals.clicks,
    conversions: totals.conversions,
    conversionValue: round(totals.conversionValue, 2),
    cost: round(totals.cost, 2),
    ctr: round(ctr, 6),
    cpc: round(cpc, 4),
    cpa: round(cpa, 4),
    roas: round(roas, 4),
    conversionRate: round(conversionRate, 6),
  };
}
