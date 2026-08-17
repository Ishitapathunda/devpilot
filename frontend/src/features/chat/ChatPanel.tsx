import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as chatApi from "../../api/chat";
import { ApiError } from "../../api/client";
import ToolCallSummary from "./ToolCallSummary";

export default function ChatPanel({ projectId }: { projectId: string }) {
  const queryClient = useQueryClient();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["chat", projectId],
    queryFn: () => chatApi.fetchChatHistory(projectId),
  });

  const sendMutation = useMutation({
    mutationFn: (content: string) => chatApi.sendChatMessage(projectId, content),
    onMutate: () => setError(null),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["chat", projectId] });
    },
    onError: (err) => {
      setError(err instanceof ApiError ? err.message : "Failed to send message");
    },
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [data, sendMutation.isPending]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const content = input.trim();
    if (!content || sendMutation.isPending) return;
    setInput("");
    sendMutation.mutate(content);
  }

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {isLoading && <p className="text-sm text-neutral-500">Loading conversation…</p>}

        {data?.messages.length === 0 && (
          <p className="text-sm text-neutral-500">
            Ask something about this project — e.g. "what does add() do?" or "list the
            files in this project."
          </p>
        )}

        {data?.messages.map((msg) => (
          <div key={msg.id} className={msg.role === "user" ? "text-right" : "text-left"}>
            <div
              className={
                "inline-block max-w-[85%] whitespace-pre-wrap rounded-lg px-3 py-2 text-sm text-left " +
                (msg.role === "user" ? "bg-neutral-100 text-neutral-900" : "bg-neutral-800")
              }
            >
              {msg.content}
              {msg.toolCalls && msg.toolCalls.length > 0 && (
                <ToolCallSummary calls={msg.toolCalls} />
              )}
            </div>
          </div>
        ))}

        {sendMutation.isPending && (
          <div className="text-left text-sm text-neutral-500">DevPilot is thinking…</div>
        )}
      </div>

      {error && <p className="px-4 text-sm text-red-400">{error}</p>}

      <form onSubmit={handleSubmit} className="flex gap-2 border-t border-neutral-800 p-4">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about this project…"
          disabled={sendMutation.isPending}
          className="flex-1 rounded border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm outline-none focus:border-neutral-500 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={sendMutation.isPending || !input.trim()}
          className="rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
