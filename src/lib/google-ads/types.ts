export type InsightSeverity = "low" | "medium" | "high";

export type GoogleAdsMetricRow = {
  date: string;
  campaignId: string;
  campaignName: string;
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  cost: number;
};

export type AggregateTotals = {
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  cost: number;
};

export type MetricSet = {
  impressions: number;
  clicks: number;
  conversions: number;
  conversionValue: number;
  cost: number;
  ctr: number;
  cpc: number;
  cpa: number;
  roas: number;
  conversionRate: number;
};

export type CampaignMetrics = {
  campaignId: string;
  campaignName: string;
  metrics: MetricSet;
};

export type TrendPoint = {
  date: string;
  metrics: MetricSet;
};

export type TrendSummary = {
  previousPeriod: MetricSet;
  currentPeriod: MetricSet;
  variationPct: {
    ctr: number;
    cpc: number;
    cpa: number;
    roas: number;
    conversionRate: number;
    cost: number;
    conversions: number;
  };
};

export type Insight = {
  id: string;
  severity: InsightSeverity;
  title: string;
  description: string;
  recommendation: string;
};

export type AnalysisMeta = {
  processedFiles: number;
  processedRows: number;
  discardedRows: number;
  processingTimeMs: number;
};

export type AnalysisResult = {
  summary: MetricSet;
  byCampaign: CampaignMetrics[];
  trends: {
    series: TrendPoint[];
    summary: TrendSummary;
  };
  insights: Insight[];
  meta: AnalysisMeta;
};

export type ParseResult = {
  rows: GoogleAdsMetricRow[];
  processedRows: number;
  discardedRows: number;
};
