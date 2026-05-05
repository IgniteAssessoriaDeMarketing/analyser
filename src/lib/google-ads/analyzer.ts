import { metricsFromTotals, safeDivide } from "./metrics";
import type {
  AggregateTotals,
  AnalysisResult,
  CampaignMetrics,
  GoogleAdsMetricRow,
  MetricSet,
  TrendPoint,
  TrendSummary,
} from "./types";

function emptyTotals(): AggregateTotals {
  return {
    impressions: 0,
    clicks: 0,
    conversions: 0,
    conversionValue: 0,
    cost: 0,
  };
}

function addRowToTotals(totals: AggregateTotals, row: GoogleAdsMetricRow): void {
  totals.impressions += row.impressions;
  totals.clicks += row.clicks;
  totals.conversions += row.conversions;
  totals.conversionValue += row.conversionValue;
  totals.cost += row.cost;
}

function mergeTotals(target: AggregateTotals, source: AggregateTotals): void {
  target.impressions += source.impressions;
  target.clicks += source.clicks;
  target.conversions += source.conversions;
  target.conversionValue += source.conversionValue;
  target.cost += source.cost;
}

function buildTrendSummary(series: TrendPoint[]): TrendSummary {
  if (series.length === 0) {
    const zero = metricsFromTotals(emptyTotals());
    return {
      previousPeriod: zero,
      currentPeriod: zero,
      variationPct: {
        ctr: 0,
        cpc: 0,
        cpa: 0,
        roas: 0,
        conversionRate: 0,
        cost: 0,
        conversions: 0,
      },
    };
  }

  const midpoint = Math.ceil(series.length / 2);
  const previous = emptyTotals();
  const current = emptyTotals();

  for (let i = 0; i < series.length; i += 1) {
    const bucket = i < midpoint ? previous : current;
    const m = series[i].metrics;
    bucket.impressions += m.impressions;
    bucket.clicks += m.clicks;
    bucket.conversions += m.conversions;
    bucket.conversionValue += m.conversionValue;
    bucket.cost += m.cost;
  }

  const previousPeriod = metricsFromTotals(previous);
  const currentPeriod = metricsFromTotals(current);
  const change = (currentValue: number, previousValue: number): number =>
    safeDivide(currentValue - previousValue, previousValue);

  return {
    previousPeriod,
    currentPeriod,
    variationPct: {
      ctr: change(currentPeriod.ctr, previousPeriod.ctr),
      cpc: change(currentPeriod.cpc, previousPeriod.cpc),
      cpa: change(currentPeriod.cpa, previousPeriod.cpa),
      roas: change(currentPeriod.roas, previousPeriod.roas),
      conversionRate: change(currentPeriod.conversionRate, previousPeriod.conversionRate),
      cost: change(currentPeriod.cost, previousPeriod.cost),
      conversions: change(currentPeriod.conversions, previousPeriod.conversions),
    },
  };
}

export function analyzeRows(
  rows: GoogleAdsMetricRow[],
  meta: { processedFiles: number; processedRows: number; discardedRows: number; processingTimeMs: number },
): AnalysisResult {
  const globalTotals = emptyTotals();
  const byCampaignMap = new Map<string, { campaignId: string; campaignName: string; totals: AggregateTotals }>();
  const byDateMap = new Map<string, AggregateTotals>();

  // Single-pass aggregation for all required views.
  for (const row of rows) {
    addRowToTotals(globalTotals, row);

    const campaignKey = `${row.campaignId}::${row.campaignName}`;
    const campaignBucket = byCampaignMap.get(campaignKey) ?? {
      campaignId: row.campaignId,
      campaignName: row.campaignName,
      totals: emptyTotals(),
    };
    addRowToTotals(campaignBucket.totals, row);
    byCampaignMap.set(campaignKey, campaignBucket);

    if (row.date !== "unknown") {
      const dateBucket = byDateMap.get(row.date) ?? emptyTotals();
      addRowToTotals(dateBucket, row);
      byDateMap.set(row.date, dateBucket);
    }
  }

  const byCampaign: CampaignMetrics[] = Array.from(byCampaignMap.values())
    .map((entry) => ({
      campaignId: entry.campaignId,
      campaignName: entry.campaignName,
      metrics: metricsFromTotals(entry.totals),
    }))
    .sort((a, b) => b.metrics.cost - a.metrics.cost);

  const series: TrendPoint[] = Array.from(byDateMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, totals]) => ({
      date,
      metrics: metricsFromTotals(totals),
    }));

  const trends = {
    series,
    summary: buildTrendSummary(series),
  };

  return {
    summary: metricsFromTotals(globalTotals),
    byCampaign,
    trends,
    insights: [],
    meta,
  };
}

export function combineRows(groups: GoogleAdsMetricRow[][]): GoogleAdsMetricRow[] {
  const merged: GoogleAdsMetricRow[] = [];
  for (const group of groups) {
    for (const row of group) merged.push(row);
  }
  return merged;
}

export function totalsFromSeries(series: TrendPoint[]): MetricSet {
  const totals = emptyTotals();
  for (const point of series) {
    mergeTotals(totals, {
      impressions: point.metrics.impressions,
      clicks: point.metrics.clicks,
      conversions: point.metrics.conversions,
      conversionValue: point.metrics.conversionValue,
      cost: point.metrics.cost,
    });
  }
  return metricsFromTotals(totals);
}
