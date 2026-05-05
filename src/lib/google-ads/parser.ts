import type { GoogleAdsMetricRow, ParseResult } from "./types";

type CanonicalField =
  | "date"
  | "campaignId"
  | "campaignName"
  | "impressions"
  | "clicks"
  | "conversions"
  | "conversionValue"
  | "cost"
  | "costMicros";

const FIELD_SYNONYMS: Record<CanonicalField, string[]> = {
  date: ["date", "day", "dia", "segments.date", "data"],
  campaignId: [
    "campaign id",
    "campaign_id",
    "campaignid",
    "campaign.id",
    "id da campanha",
    "id campaign",
  ],
  campaignName: [
    "campaign",
    "campaign name",
    "campaign_name",
    "campaignname",
    "nome da campanha",
    "campanha",
  ],
  impressions: ["impressions", "impr.", "impr", "impressoes", "impressões"],
  clicks: ["clicks", "cliques"],
  conversions: ["conversions", "conv.", "conv", "conversoes", "conversões"],
  conversionValue: [
    "conv. value",
    "conversion value",
    "conversions value",
    "valor de conversao",
    "valor de conversão",
    "all conv. value",
  ],
  cost: ["cost", "custo", "amount spent"],
  costMicros: ["cost_micros", "metrics.cost_micros"],
};

function normalizeHeader(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/["']/g, "")
    .replace(/\s+/g, " ");
}

function parseNumber(raw: string | undefined): number {
  if (!raw) return 0;
  const value = raw
    .trim()
    .replace(/\u00a0/g, "")
    .replace(/\s+/g, "")
    .replace(/[R$r$%]/g, "");
  if (!value) return 0;

  // Handles both EN and PT-BR numeric formats.
  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  let sanitized = value;

  if (lastComma > lastDot) {
    sanitized = value.replace(/\./g, "").replace(",", ".");
  } else if (lastDot > lastComma) {
    sanitized = value.replace(/,/g, "");
  }

  const n = Number(sanitized);
  return Number.isFinite(n) ? n : 0;
}

function detectDelimiter(headerLine: string): "," | ";" | "\t" {
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semicolonCount = (headerLine.match(/;/g) ?? []).length;
  const tabCount = (headerLine.match(/\t/g) ?? []).length;

  if (semicolonCount >= commaCount && semicolonCount >= tabCount && semicolonCount > 0) return ";";
  if (tabCount >= commaCount && tabCount >= semicolonCount && tabCount > 0) return "\t";
  return ",";
}

function splitCsvLine(line: string, delimiter: "," | ";" | "\t"): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === "\"") {
      if (inQuotes && line[i + 1] === "\"") {
        current += "\"";
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === delimiter && !inQuotes) {
      values.push(current);
      current = "";
      continue;
    }

    current += ch;
  }
  values.push(current);
  return values.map((entry) => entry.trim());
}

function findColumnIndex(headers: string[], field: CanonicalField): number {
  const normalizedSynonyms = FIELD_SYNONYMS[field].map(normalizeHeader);
  return headers.findIndex((header) => normalizedSynonyms.includes(normalizeHeader(header)));
}

function parseDate(raw: string | undefined): string {
  if (!raw) return "";
  const value = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
    const [dd, mm, yyyy] = value.split("/");
    return `${yyyy}-${mm}-${dd}`;
  }
  const normalized = value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  const monthMap: Record<string, string> = {
    jan: "01",
    fev: "02",
    mar: "03",
    abr: "04",
    mai: "05",
    jun: "06",
    jul: "07",
    ago: "08",
    set: "09",
    out: "10",
    nov: "11",
    dez: "12",
  };
  const ptLongMatch = normalized.match(/(\d{1,2})\s+de\s+([a-z]{3})\.?\s+de\s+(\d{4})/);
  if (ptLongMatch) {
    const [, day, monthAbbr, year] = ptLongMatch;
    const month = monthMap[monthAbbr];
    if (month) {
      return `${year}-${month}-${day.padStart(2, "0")}`;
    }
  }
  return value;
}

export function parseGoogleAdsCsv(csvText: string): ParseResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    return { rows: [], processedRows: 0, discardedRows: 0 };
  }

  const delimiter = detectDelimiter(lines[0]);
  const headers = splitCsvLine(lines[0], delimiter);
  const dateIdx = findColumnIndex(headers, "date");
  const campaignIdIdx = findColumnIndex(headers, "campaignId");
  const campaignNameIdx = findColumnIndex(headers, "campaignName");
  const impressionsIdx = findColumnIndex(headers, "impressions");
  const clicksIdx = findColumnIndex(headers, "clicks");
  const conversionsIdx = findColumnIndex(headers, "conversions");
  const conversionValueIdx = findColumnIndex(headers, "conversionValue");
  const costIdx = findColumnIndex(headers, "cost");
  const costMicrosIdx = findColumnIndex(headers, "costMicros");

  const rows: GoogleAdsMetricRow[] = [];
  let processedRows = 0;
  let discardedRows = 0;
  const hasDateColumn = dateIdx >= 0;
  const hasCampaignColumn = campaignNameIdx >= 0;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCsvLine(lines[i], delimiter);
    processedRows += 1;

    const date = hasDateColumn ? parseDate(cols[dateIdx] ?? "") : "unknown";
    const campaignId = (cols[campaignIdIdx] ?? "").trim();
    const campaignName = hasCampaignColumn ? (cols[campaignNameIdx] ?? "").trim() : "Geral";

    const impressions = parseNumber(cols[impressionsIdx]);
    const clicks = parseNumber(cols[clicksIdx]);
    const conversions = parseNumber(cols[conversionsIdx]);
    const conversionValue = parseNumber(cols[conversionValueIdx]);
    const explicitCost = parseNumber(cols[costIdx]);
    const costMicros = parseNumber(cols[costMicrosIdx]);
    const cost = explicitCost > 0 ? explicitCost : costMicros / 1_000_000;

    const hasAnySignal =
      impressions > 0 || clicks > 0 || conversions > 0 || conversionValue > 0 || cost > 0;
    if (!campaignName || !date || !hasAnySignal) {
      discardedRows += 1;
      continue;
    }

    rows.push({
      date,
      campaignId: campaignId || campaignName.toLowerCase().replace(/\s+/g, "-"),
      campaignName,
      impressions,
      clicks,
      conversions,
      conversionValue,
      cost,
    });
  }

  return {
    rows,
    processedRows,
    discardedRows,
  };
}
