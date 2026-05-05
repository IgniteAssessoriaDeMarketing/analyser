import assert from "node:assert/strict";
import test from "node:test";
import { analyzeRows } from "../analyzer";
import { buildInsights } from "../insights";
import { parseGoogleAdsCsv } from "../parser";

test("parser deve normalizar headers e converter cost_micros", () => {
  const csv = [
    "Date,Campaign,Impressions,Clicks,Conversions,Conv. value,cost_micros",
    "2026-05-01,Campanha A,1000,100,10,500,120000000",
  ].join("\n");

  const parsed = parseGoogleAdsCsv(csv);

  assert.equal(parsed.processedRows, 1);
  assert.equal(parsed.discardedRows, 0);
  assert.equal(parsed.rows[0].cost, 120);
  assert.equal(parsed.rows[0].campaignName, "Campanha A");
});

test("análise deve agregar métricas globais, campanhas e tendências", () => {
  const csv = [
    "Date,Campaign,Campaign ID,Impressions,Clicks,Conversions,Conv. value,Cost",
    "2026-05-01,Campanha A,1,1000,100,10,500,100",
    "2026-05-02,Campanha A,1,500,50,4,180,60",
    "2026-05-02,Campanha B,2,300,24,3,150,40",
  ].join("\n");

  const parsed = parseGoogleAdsCsv(csv);
  const result = analyzeRows(parsed.rows, {
    processedFiles: 1,
    processedRows: parsed.processedRows,
    discardedRows: parsed.discardedRows,
    processingTimeMs: 5,
  });

  assert.equal(result.summary.impressions, 1800);
  assert.equal(result.summary.clicks, 174);
  assert.equal(result.summary.conversions, 17);
  assert.equal(result.summary.cost, 200);
  assert.equal(result.byCampaign.length, 2);
  assert.equal(result.trends.series.length, 2);
});

test("insights devem retornar pelo menos um item", () => {
  const csv = [
    "Date,Campaign,Impressions,Clicks,Conversions,Conv. value,Cost",
    "2026-05-01,Campanha A,1000,100,12,480,100",
    "2026-05-02,Campanha A,1000,80,9,360,100",
    "2026-05-03,Campanha A,1000,40,4,120,100",
  ].join("\n");

  const parsed = parseGoogleAdsCsv(csv);
  const result = analyzeRows(parsed.rows, {
    processedFiles: 1,
    processedRows: parsed.processedRows,
    discardedRows: parsed.discardedRows,
    processingTimeMs: 5,
  });

  const insights = buildInsights({
    summary: result.summary,
    trends: result.trends.series,
  });

  assert.ok(insights.length >= 1);
});

test("parser deve aceitar CSV delimitado por ponto e vírgula", () => {
  const csv = [
    "Dia;Campanha;Impressões;Cliques;Conversões;Valor de conversão;Custo",
    "01/05/2026;Campanha BR;1000;100;12;480,50;100,25",
  ].join("\n");

  const parsed = parseGoogleAdsCsv(csv);

  assert.equal(parsed.processedRows, 1);
  assert.equal(parsed.discardedRows, 0);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].date, "2026-05-01");
  assert.equal(parsed.rows[0].campaignName, "Campanha BR");
  assert.equal(parsed.rows[0].conversionValue, 480.5);
  assert.equal(parsed.rows[0].cost, 100.25);
});

test("parser deve aceitar moeda BRL e data textual do Google Ads", () => {
  const csv = [
    "Data,Cliques,Custo,Conversões",
    "\"qua., 8 de abr. de 2026\",17,\"R$ 8,90\",\"9,00\"",
  ].join("\n");

  const parsed = parseGoogleAdsCsv(csv);
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.rows[0].date, "2026-04-08");
  assert.equal(parsed.rows[0].cost, 8.9);
  assert.equal(parsed.rows[0].clicks, 17);
});
