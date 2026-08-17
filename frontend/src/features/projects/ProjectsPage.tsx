import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import * as projectsApi from "../../api/projects";
import { useAuth } from "../auth/AuthContext";
import { ApiError } from "../../api/client";

export default function ProjectsPage() {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const {
    data,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["projects"],
    queryFn: projectsApi.listProjects,
  });

  const createMutation = useMutation({
    mutationFn: projectsApi.createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      setName("");
      setDescription("");
      setFormError(null);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : "Failed to create project");
    },
  });

  const deleteMutation = useMutation({
    mutationFn: projectsApi.deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });

  function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    createMutation.mutate({ name, description: description || undefined });
  }

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-neutral-800 px-6 py-4">
        <h1 className="text-lg font-semibold">DevPilot</h1>
        <div className="flex items-center gap-4 text-sm text-neutral-400">
          <span>{user?.email}</span>
          <button onClick={logout} className="text-neutral-300 underline">
            Log out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-6 py-8 space-y-8">
        <section>
          <h2 className="mb-3 text-sm font-medium text-neutral-400">New project</h2>
          <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:flex-row">
            <input
              placeholder="Project name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="flex-1 rounded border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm outline-none focus:border-neutral-500"
            />
            <input
              placeholder="Description (optional)"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="flex-1 rounded border border-neutral-700 bg-neutral-950 px-3 py-2 text-sm outline-none focus:border-neutral-500"
            />
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="rounded bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-900 disabled:opacity-50"
            >
              {createMutation.isPending ? "Creating…" : "Create"}
            </button>
          </form>
          {formError && <p className="mt-2 text-sm text-red-400">{formError}</p>}
        </section>

        <section>
          <h2 className="mb-3 text-sm font-medium text-neutral-400">Your projects</h2>

          {isLoading && <p className="text-sm text-neutral-500">Loading…</p>}
          {isError && <p className="text-sm text-red-400">Failed to load projects.</p>}

          {data?.projects.length === 0 && (
            <p className="text-sm text-neutral-500">
              No projects yet — create one above to get started.
            </p>
          )}

          <ul className="space-y-2">
            {data?.projects.map((project) => (
              <li
                key={project.id}
                className="flex items-center justify-between rounded border border-neutral-800 bg-neutral-900 px-4 py-3"
              >
                <div>
                  <Link to={`/projects/${project.id}`} className="font-medium hover:underline">
                    {project.name}
                  </Link>
                  {project.description && (
                    <p className="text-sm text-neutral-500">{project.description}</p>
                  )}
                </div>
                <button
                  onClick={() => deleteMutation.mutate(project.id)}
                  disabled={deleteMutation.isPending}
                  className="text-sm text-red-400 hover:text-red-300 disabled:opacity-50"
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
