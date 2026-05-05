"use client";

import { useMemo, useState } from "react";

export default function HomePage() {
  const [files, setFiles] = useState<File[]>([]);
  const [responseJson, setResponseJson] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fileLabel = useMemo(() => {
    if (files.length === 0) return "Nenhum arquivo selecionado";
    if (files.length === 1) return files[0].name;
    return `${files.length} arquivos selecionados`;
  }, [files]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setResponseJson("");

    if (files.length === 0) {
      setErrorMessage("Selecione pelo menos um CSV.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append("files", file);
      }

      const response = await fetch("/api/google-ads/analyze", {
        method: "POST",
        body: formData,
      });

      const payload = await response.json();
      if (!response.ok) {
        setErrorMessage(payload?.error ?? "Erro ao processar arquivos.");
        return;
      }

      setResponseJson(JSON.stringify(payload, null, 2));
    } catch {
      setErrorMessage("Falha de conexão ao chamar a API.");
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyJson() {
    if (!responseJson) return;
    await navigator.clipboard.writeText(responseJson);
  }

  return (
    <main style={{ fontFamily: "sans-serif", padding: 24, maxWidth: 960, margin: "0 auto" }}>
      <h1>Ignite Analyser</h1>
      <p>Envie arquivos CSV do Google Ads e copie o JSON analisado.</p>

      <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12, marginTop: 16 }}>
        <label htmlFor="csv-files">Arquivos CSV</label>
        <input
          id="csv-files"
          type="file"
          multiple
          accept=".csv,text/csv"
          onChange={(event) => setFiles(Array.from(event.target.files ?? []))}
        />
        <small>{fileLabel}</small>

        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Processando..." : "Enviar e analisar"}
        </button>
      </form>

      {errorMessage ? (
        <p style={{ marginTop: 16, color: "#b00020", fontWeight: 600 }}>{errorMessage}</p>
      ) : null}

      <section style={{ marginTop: 24, display: "grid", gap: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0 }}>JSON de resposta</h2>
          <button type="button" onClick={handleCopyJson} disabled={!responseJson}>
            Copiar JSON
          </button>
        </div>
        <textarea
          readOnly
          value={responseJson}
          placeholder="O JSON analisado vai aparecer aqui..."
          style={{
            width: "100%",
            minHeight: 380,
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
            fontSize: 13,
            lineHeight: 1.4,
            padding: 12,
          }}
        />
      </section>
    </main>
  );
}
