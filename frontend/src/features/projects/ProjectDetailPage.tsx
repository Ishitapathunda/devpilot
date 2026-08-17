import { Link, useParams, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import * as projectsApi from "../../api/projects";
import ChatPanel from "../chat/ChatPanel";
import AgentWorkspacePage from "../agent-workspace/AgentWorkspacePage";
import DocumentsPanel from "../documents/DocumentsPanel";
import EvaluationDashboard from "../evaluation/EvaluationDashboard";

const TABS = [
  { key: "chat", label: "Chat" },
  { key: "workspace", label: "Agent Workspace" },
  { key: "documents", label: "Documentation" },
  { key: "evaluation", label: "Evaluation" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();

  const { data, isLoading, isError } = useQuery({
    queryKey: ["project", id],
    queryFn: () => projectsApi.getProject(id!),
    enabled: !!id,
  });

  if (!id) return null;

  const activeTab: TabKey =
    (TABS.find((t) => location.pathname.endsWith(t.key))?.key as TabKey) ?? "chat";

  return (
    <div className="flex h-screen flex-col">
      <header className="border-b border-neutral-800 px-6 py-4">
        <div className="flex items-center gap-4">
          <Link to="/projects" className="text-sm text-neutral-400 hover:text-neutral-200">
            ← Projects
          </Link>
          {isLoading && <span className="text-sm text-neutral-500">Loading…</span>}
          {isError && <span className="text-sm text-red-400">Failed to load project</span>}
          {data && <h1 className="text-lg font-semibold">{data.project.name}</h1>}
        </div>

        <nav className="mt-3 flex gap-1">
          {TABS.map((tab) => (
            <Link
              key={tab.key}
              to={tab.key === "chat" ? `/projects/${id}` : `/projects/${id}/${tab.key}`}
              className={
                "rounded px-3 py-1.5 text-sm " +
                (activeTab === tab.key
                  ? "bg-neutral-800 text-neutral-100"
                  : "text-neutral-400 hover:bg-neutral-900")
              }
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </header>

      <main className="flex-1 overflow-hidden">
        {activeTab === "chat" && <ChatPanel projectId={id} />}
        {activeTab === "workspace" && <AgentWorkspacePage />}
        {activeTab === "documents" && (
          <div className="h-full overflow-y-auto">
            <DocumentsPanel />
          </div>
        )}
        {activeTab === "evaluation" && (
          <div className="h-full overflow-y-auto">
            <EvaluationDashboard />
          </div>
        )}
      </main>
    </div>
  );
}
