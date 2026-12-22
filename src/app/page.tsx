"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type User = { id: string; name: string; email: string };
type Workspace = { id: string; name: string; role: string };
type Project = { id: string; name: string; status: string; description: string | null };
type Task = {
  id: string;
  title: string;
  description: string | null;
  status: "backlog" | "todo" | "in_progress" | "in_review" | "done";
  priority: "low" | "medium" | "high" | "urgent";
  assigneeId: string | null;
  dueDate: string | null;
};

const columns: { id: Task["status"]; label: string }[] = [
  { id: "backlog", label: "Backlog" },
  { id: "todo", label: "To do" },
  { id: "in_progress", label: "In progress" },
  { id: "in_review", label: "In review" },
  { id: "done", label: "Done" },
];

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options?.body ? { "Content-Type": "application/json" } : {}),
      ...options?.headers,
    },
    credentials: "include",
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error || data.message || `Request failed (${response.status})`);
  }

  return data as T;
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [projectId, setProjectId] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [projectName, setProjectName] = useState("");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<Task["priority"]>("medium");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadWorkspaces = useCallback(async () => {
    const data = await request<{ workspaces: Workspace[] }>("/api/workspaces");
    setWorkspaces(data.workspaces);
    if (data.workspaces.length > 0) {
      setWorkspaceId((current) =>
        data.workspaces.some((workspace) => workspace.id === current)
          ? current
          : data.workspaces[0].id,
      );
    }
  }, []);

  useEffect(() => {
    let active = true;

    async function initialise() {
      try {
        const data = await request<{ user: User } | null>("/api/auth/get-session");
        if (!active) return;

        if (data?.user) {
          setUser(data.user);
          const result = await request<{ workspaces: Workspace[] }>("/api/workspaces");
          if (!active) return;
          setWorkspaces(result.workspaces);
          if (result.workspaces.length > 0) setWorkspaceId(result.workspaces[0].id);
        }
      } catch {
        if (active) setError("Unable to connect to Workspace Project Manager. Please refresh the page.");
      } finally {
        if (active) setLoading(false);
      }
    }

    void initialise();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!workspaceId) return;

    let active = true;

    request<{ projects: Project[] }>(`/api/workspaces/${workspaceId}/projects`)
      .then((data) => {
        if (!active) return;
        setProjects(data.projects);
        const nextProjectId = data.projects[0]?.id ?? "";
        setProjectId(nextProjectId);
        if (!nextProjectId) setTasks([]);
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message);
      });

    return () => { active = false; };
  }, [workspaceId]);

  useEffect(() => {
    if (!workspaceId || !projectId) return;

    let active = true;

    request<{ tasks: Task[] }>(
      `/api/workspaces/${workspaceId}/projects/${projectId}/tasks`,
    )
      .then((data) => {
        if (active) setTasks(data.tasks);
      })
      .catch((reason: Error) => {
        if (active) setError(reason.message);
      });

    return () => { active = false; };
  }, [workspaceId, projectId]);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const data = await request<{ user: User }>("/api/auth/sign-in/email", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      setUser(data.user);
      setPassword("");
      await loadWorkspaces();
      setNotice("Welcome to Workspace Project Manager.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
      setLoading(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");

    try {
      await request("/api/auth/sign-out", { method: "POST" });
      setUser(null);
      setWorkspaces([]);
      setProjects([]);
      setTasks([]);
      setWorkspaceId("");
      setProjectId("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-out failed.");
    } finally {
      setBusy(false);
    }
  }

  async function createWorkspace(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspaceName.trim()) return;
    setBusy(true);
    setError("");

    try {
      await request("/api/workspaces", {
        method: "POST",
        body: JSON.stringify({ name: workspaceName }),
      });
      setWorkspaceName("");
      await loadWorkspaces();
      setNotice("Workspace created.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create workspace.");
    } finally {
      setBusy(false);
    }
  }

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspaceId || !projectName.trim()) return;
    setBusy(true);
    setError("");

    try {
      const data = await request<{ project: Project }>(
        `/api/workspaces/${workspaceId}/projects`,
        {
          method: "POST",
          body: JSON.stringify({ name: projectName }),
        },
      );
      setProjectName("");
      setProjects((current) => [data.project, ...current]);
      setProjectId(data.project.id);
      setNotice("Project created.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create project.");
    } finally {
      setBusy(false);
    }
  }

  async function createTask(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspaceId || !projectId || !taskTitle.trim()) return;
    setBusy(true);
    setError("");

    try {
      const data = await request<{ task: Task }>(
        `/api/workspaces/${workspaceId}/projects/${projectId}/tasks`,
        {
          method: "POST",
          body: JSON.stringify({
            title: taskTitle,
            priority: taskPriority,
          }),
        },
      );
      setTasks((current) => [data.task, ...current]);
      setTaskTitle("");
      setNotice("Task created.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not create task.");
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(task: Task, status: Task["status"]) {
    if (task.status === status) return;
    setError("");

    try {
      const data = await request<{ task: Task }>(
        `/api/workspaces/${workspaceId}/projects/${projectId}/tasks/${task.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status }),
        },
      );
      setTasks((current) =>
        current.map((item) => item.id === task.id ? data.task : item),
      );
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update task.");
    }
  }

  const completed = tasks.filter((task) => task.status === "done").length;
  const inProgress = tasks.filter((task) => task.status === "in_progress").length;
  const overdue = tasks.filter(
    (task) => task.dueDate && new Date(task.dueDate) < new Date() && task.status !== "done",
  ).length;

  if (loading) {
    return <main className="loading-screen">Loading Workspace Project Manager...</main>;
  }

  if (!user) {
    return (
      <main className="auth-screen">
        <section className="auth-card">
          <div className="brand-mark">W</div>
          <p className="eyebrow">WORKSPACE PROJECT MANAGER</p>
          <h1>Work better, together.</h1>
          <p className="muted">Sign in to manage your projects and team.</p>

          {error && <div className="alert error">{error}</div>}

          <form onSubmit={signIn} className="stack-form">
            <label>Email address
              <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
            </label>
            <label>Password
              <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />
            </label>
            <button className="primary-button" disabled={busy}>
              {busy ? "Signing in..." : "Sign in"}
            </button>
          </form>
          <p className="auth-footnote">Secure project collaboration for your team.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <Link className="brand" href="/">
          <span className="brand-mark small">W</span>
          <span>Workspace Project Manager</span>
        </Link>

        <div className="sidebar-section">
          <span className="sidebar-label">WORKSPACE</span>
          <select
            aria-label="Select workspace"
            value={workspaceId}
            onChange={(event) => setWorkspaceId(event.target.value)}
          >
            {workspaces.length === 0 && <option value="">No workspaces</option>}
            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>{workspace.name}</option>
            ))}
          </select>

          <form onSubmit={createWorkspace} className="inline-create">
            <input
              aria-label="New workspace name"
              placeholder="New workspace..."
              value={workspaceName}
              onChange={(event) => setWorkspaceName(event.target.value)}
              minLength={2}
              maxLength={120}
            />
            <button disabled={busy || workspaceName.trim().length < 2} title="Create workspace">+</button>
          </form>
        </div>

        <div className="sidebar-section">
          <span className="sidebar-label">PROJECTS</span>
          <div className="project-nav">
            {projects.map((project) => (
              <button
                key={project.id}
                className={project.id === projectId ? "project-link active" : "project-link"}
                onClick={() => setProjectId(project.id)}
              >
                <span className="project-dot" />
                <span>{project.name}</span>
              </button>
            ))}
            {projects.length === 0 && <p className="sidebar-empty">No projects yet</p>}
          </div>

          <form onSubmit={createProject} className="inline-create">
            <input
              aria-label="New project name"
              placeholder="New project..."
              value={projectName}
              onChange={(event) => setProjectName(event.target.value)}
              minLength={2}
              maxLength={160}
            />
            <button disabled={busy || !workspaceId || projectName.trim().length < 2} title="Create project">+</button>
          </form>
        </div>

        <div className="sidebar-bottom">
          <div className="user-block">
            <div className="avatar">{user.name?.charAt(0)?.toUpperCase() || "U"}</div>
            <div className="user-info">
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
          </div>
          <button className="signout-button" onClick={signOut} disabled={busy}>Sign out</button>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{projects.find((project) => project.id === projectId)?.name || "Overview"}</strong>
          </div>
          <span className="status-indicator">All changes saved</span>
        </header>

        <div className="page-content">
          {error && <div className="alert error">{error}<button onClick={() => setError("")}>Dismiss</button></div>}
          {notice && <div className="alert success">{notice}<button onClick={() => setNotice("")}>Dismiss</button></div>}

          <div className="page-heading">
            <div>
              <p className="eyebrow">PROJECT OVERVIEW</p>
              <h1>{projects.find((project) => project.id === projectId)?.name || "Your workspace"}</h1>
              <p className="muted">Plan, track and deliver work with your team.</p>
            </div>
            <span className="date-label">{new Date().toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</span>
          </div>

          <section className="stats-grid">
            <article className="stat-card">
              <span className="stat-label">Total tasks</span>
              <strong>{tasks.length}</strong>
              <span className="stat-note">In this project</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">In progress</span>
              <strong>{inProgress}</strong>
              <span className="stat-note">Currently active</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Completed</span>
              <strong>{completed}</strong>
              <span className="stat-note">{tasks.length ? Math.round((completed / tasks.length) * 100) : 0}% of all tasks</span>
            </article>
            <article className="stat-card">
              <span className="stat-label">Overdue</span>
              <strong>{overdue}</strong>
              <span className="stat-note">Need attention</span>
            </article>
          </section>

          <section className="board-section">
            <div className="board-heading">
              <div>
                <h2>Project board</h2>
                <p className="muted">Track work from backlog to completion.</p>
              </div>
              <form className="task-create" onSubmit={createTask}>
                <input
                  aria-label="Task title"
                  placeholder="Add a task..."
                  value={taskTitle}
                  onChange={(event) => setTaskTitle(event.target.value)}
                  minLength={2}
                  maxLength={200}
                  disabled={!projectId}
                />
                <select aria-label="Task priority" value={taskPriority} onChange={(event) => setTaskPriority(event.target.value as Task["priority"])}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
                <button className="primary-button" disabled={busy || !projectId || taskTitle.trim().length < 2}>Add task</button>
              </form>
            </div>

            {!workspaceId ? (
              <div className="empty-state">
                <h3>Create your first workspace</h3>
                <p>Use the workspace field in the sidebar to get started.</p>
              </div>
            ) : !projectId ? (
              <div className="empty-state">
                <h3>Create your first project</h3>
                <p>Add a project from the sidebar to start organising work.</p>
              </div>
            ) : (
              <div className="kanban-board">
                {columns.map((column) => {
                  const columnTasks = tasks.filter((task) => task.status === column.id);

                  return (
                    <section className="kanban-column" key={column.id}>
                      <div className="column-heading">
                        <div className="column-title">
                          <span className={`column-indicator ${column.id}`} />
                          <h3>{column.label}</h3>
                        </div>
                        <span className="task-count">{columnTasks.length}</span>
                      </div>

                      <div className="task-list">
                        {columnTasks.map((task) => (
                          <article className="task-card" key={task.id}>
                            <div className="task-card-top">
                              <span className={`priority ${task.priority}`}>{task.priority}</span>
                              <span className="task-menu-mark">•••</span>
                            </div>
                            <h4>{task.title}</h4>
                            {task.description && <p>{task.description}</p>}
                            <div className="task-card-footer">
                              <span className="task-id">#{task.id.slice(0, 6)}</span>
                              <select
                                aria-label={`Change status for ${task.title}`}
                                value={task.status}
                                onChange={(event) => void changeStatus(task, event.target.value as Task["status"])}
                              >
                                {columns.map((item) => (
                                  <option key={item.id} value={item.id}>{item.label}</option>
                                ))}
                              </select>
                            </div>
                          </article>
                        ))}
                        {columnTasks.length === 0 && (
                          <div className="column-empty">No tasks here</div>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}
