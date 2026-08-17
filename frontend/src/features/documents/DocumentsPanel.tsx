import { useState, type FormEvent } from "react";
import { useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as documentsApi from "../../api/documents";
import { ApiError } from "../../api/client";

export default function DocumentsPanel() {
  const { id: projectId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [sourceName, setSourceName] = useState("");
  const [content, setContent] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ["documents", projectId],
    queryFn: () => documentsApi.listDocumentSources(projectId!),
    enabled: !!projectId,
  });

  const ingestMutation = useMutation({
    mutationFn: () => documentsApi.ingestDocument(projectId!, sourceName, content),
    onSuccess: () => {
      setSourceName("");
      setContent("");
      setError(null);
      queryClient.invalidateQueries({ queryKey: ["documents", projectId] });
    },
    onError: (err) => {
      setError(
        err instanceof ApiError
          ? err.message
          : "Failed to ingest document",
      );
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!sourceName.trim() || !content.trim()) return;
    ingestMutation.mutate();
  }

  return (
    <div className="p-6">
      <h1 className="mb-1 text-lg font-semibold">Project documentation (RAG)</h1>
      <p className="mb-4 text-sm text-neutral-500">
        Paste in a README, architecture note, or API doc. It gets chunked and embedded, and
        the chat assistant will pull relevant pieces into its answers automatically.
      </p>

      <form onSubmit={handleSubmit} className="mb-6 space-y-2">
        <input
          value={sourceName}
          onChange={(e) => setSourceName(e.target.value)}
          placeholder="Document name, e.g. 'API.md'"
          className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm outline-none focus:border-neutral-500"
        />
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Paste document content…"
          rows={8}
          className="w-full rounded border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm outline-none focus:border-neutral-500"
        />
        <button
          type="submit"
          disabled={ingestMutation.isPending || !sourceName.trim() || !content.trim()}
          className="rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 disabled:opacity-50"
        >
          {ingestMutation.isPending ? "Ingesting…" : "Ingest document"}
        </button>
        {error && <p className="text-sm text-red-400">{error}</p>}
        {ingestMutation.isSuccess && (
          <p className="text-sm text-green-400">
            Ingested {ingestMutation.data.chunksCreated} chunks.
          </p>
        )}
      </form>

      <h2 className="mb-2 text-sm font-medium text-neutral-400">Ingested documents</h2>
      <ul className="space-y-1 text-sm text-neutral-300">
        {data?.sources.map((s) => (
          <li key={s}>📄 {s}</li>
        ))}
        {data?.sources.length === 0 && <p className="text-neutral-500">None yet.</p>}
      </ul>
    </div>
  );
}
