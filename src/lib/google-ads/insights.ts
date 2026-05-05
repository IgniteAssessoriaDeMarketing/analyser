import type { Insight, MetricSet, TrendPoint } from "./types";

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((acc, value) => acc + value, 0) / values.length;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

export function buildInsights(params: {
  summary: MetricSet;
  trends: TrendPoint[];
}): Insight[] {
  const { summary, trends } = params;
  const insights: Insight[] = [];

  const ctrSeries = trends.map((t) => t.metrics.ctr);
  const cpaSeries = trends.map((t) => t.metrics.cpa).filter((v) => v > 0);
  const conversionsSeries = trends.map((t) => t.metrics.conversions);
  const costSeries = trends.map((t) => t.metrics.cost);

  const lastCtr = ctrSeries.at(-1) ?? 0;
  const baselineCtr = average(ctrSeries.slice(Math.max(0, ctrSeries.length - 7), Math.max(0, ctrSeries.length - 1)));
  if (baselineCtr > 0 && lastCtr < baselineCtr * 0.7) {
    insights.push({
      id: "ctr-drop",
      severity: "high",
      title: "Queda relevante de CTR",
      description: "A CTR do período mais recente está significativamente abaixo da média recente.",
      recommendation: "Revisar criativos, termos de busca e alinhamento de intenção por campanha.",
    });
  }

  const cpaMedian = median(cpaSeries);
  const currentCpa = summary.cpa;
  if (cpaMedian > 0 && currentCpa > cpaMedian * 1.25) {
    insights.push({
      id: "cpa-high",
      severity: "medium",
      title: "CPA acima do histórico",
      description: "O CPA consolidado está acima da mediana do período analisado.",
      recommendation: "Rebalancear orçamento para campanhas com maior taxa de conversão e menor CPC.",
    });
  }

  const last3Conversions = conversionsSeries.slice(-3);
  const isDecliningConversions =
    last3Conversions.length === 3 &&
    last3Conversions[0] > last3Conversions[1] &&
    last3Conversions[1] > last3Conversions[2];
  const avgCostRecent = average(costSeries.slice(-3));
  if (isDecliningConversions && avgCostRecent >= average(costSeries) * 0.8) {
    insights.push({
      id: "conversion-decline",
      severity: "high",
      title: "Conversões em queda com gasto estável",
      description: "As conversões caem em sequência enquanto o investimento permanece elevado.",
      recommendation: "Priorizar campanhas/ad groups com melhor ROAS e pausar termos de baixa qualidade.",
    });
  }

  if (insights.length === 0) {
    insights.push({
      id: "stable-performance",
      severity: "low",
      title: "Sem anomalias críticas",
      description: "Não foram detectados desvios fortes para os critérios da versão inicial.",
      recommendation: "Manter monitoramento diário e revisar metas de CPA/ROAS semanalmente.",
    });
  }

  return insights;
}
