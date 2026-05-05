import { NextResponse } from "next/server";
import { analyzeRows, combineRows } from "../../../../lib/google-ads/analyzer";
import { buildInsights } from "../../../../lib/google-ads/insights";
import { parseGoogleAdsCsv } from "../../../../lib/google-ads/parser";

export async function POST(request: Request) {
  const startedAt = Date.now();
  const formData = await request.formData();
  const files = formData.getAll("files");

  if (!files.length) {
    return NextResponse.json(
      { error: "Nenhum arquivo enviado. Use multipart/form-data com files[] (CSV)." },
      { status: 400 },
    );
  }

  const parseResults = [];
  for (const item of files) {
    if (!(item instanceof File)) {
      return NextResponse.json({ error: "Todos os itens em files[] devem ser arquivos válidos." }, { status: 400 });
    }

    const csvText = await item.text();
    parseResults.push(parseGoogleAdsCsv(csvText));
  }

  const rows = combineRows(parseResults.map((result) => result.rows));
  const processedRows = parseResults.reduce((acc, r) => acc + r.processedRows, 0);
  const discardedRows = parseResults.reduce((acc, r) => acc + r.discardedRows, 0);

  const result = analyzeRows(rows, {
    processedFiles: files.length,
    processedRows,
    discardedRows,
    processingTimeMs: Date.now() - startedAt,
  });

  result.insights = buildInsights({
    summary: result.summary,
    trends: result.trends.series,
  });

  return NextResponse.json(result, { status: 200 });
}
