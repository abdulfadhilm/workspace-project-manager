import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createProject,
  getWorkspaceProjects,
} from "@/lib/dal/projects";
import {
  createTask,
  getProjectTasks,
  updateTask,
} from "@/lib/dal/tasks";
import {
  AuthenticationRequiredError,
  InvalidRequestError,
  WorkspaceAccessDeniedError,
} from "@/lib/errors";

import {
  GET as getProjects,
  POST as createProjectRoute,
} from "@/app/api/workspaces/[workspaceId]/projects/route";

import {
  GET as getTasks,
  POST as createTaskRoute,
} from "@/app/api/workspaces/[workspaceId]/projects/[projectId]/tasks/route";

import {
  PATCH as updateTaskRoute,
} from "@/app/api/workspaces/[workspaceId]/projects/[projectId]/tasks/[taskId]/route";

vi.mock("@/lib/dal/projects", () => ({
  createProject: vi.fn(),
  getWorkspaceProjects: vi.fn(),
}));

vi.mock("@/lib/dal/tasks", () => ({
  createTask: vi.fn(),
  getProjectTasks: vi.fn(),
  updateTask: vi.fn(),
}));

const params = {
  workspaceId: "workspace-1",
  projectId: "project-1",
  taskId: "task-1",
};

function jsonRequest(body: unknown, method = "POST") {
  return new Request("http://localhost/api/test", {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function routeContext() {
  return { params: Promise.resolve(params) };
}

describe("Project API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns workspace projects", async () => {
    const projects = [{ id: "project-1", name: "Website Redesign" }];
    vi.mocked(getWorkspaceProjects).mockResolvedValue(projects as never);

    const response = await getProjects(
      new Request("http://localhost/api/test"),
      routeContext(),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ projects });
    expect(getWorkspaceProjects).toHaveBeenCalledWith("workspace-1");
  });

  it("returns 401 when project retrieval requires authentication", async () => {
    vi.mocked(getWorkspaceProjects).mockRejectedValue(
      new AuthenticationRequiredError(),
    );

    const response = await getProjects(
      new Request("http://localhost/api/test"),
      routeContext(),
    );

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: "Authentication required.",
    });
  });

  it("creates a project", async () => {
    const project = { id: "project-1", name: "Website Redesign" };
    vi.mocked(createProject).mockResolvedValue(project as never);

    const response = await createProjectRoute(
      jsonRequest({
        name: "Website Redesign",
        description: "Redesign the company website.",
        status: "active",
      }),
      routeContext(),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ project });
    expect(createProject).toHaveBeenCalledWith("workspace-1", {
      name: "Website Redesign",
      description: "Redesign the company website.",
      status: "active",
    });
  });

  it("rejects unknown project properties", async () => {
    const response = await createProjectRoute(
      jsonRequest({
        name: "Website Redesign",
        role: "owner",
      }),
      routeContext(),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid project details.",
    });
    expect(createProject).not.toHaveBeenCalled();
  });

  it("rejects an invalid project status", async () => {
    const response = await createProjectRoute(
      jsonRequest({
        name: "Website Redesign",
        status: "invalid",
      }),
      routeContext(),
    );

    expect(response.status).toBe(400);
    expect(createProject).not.toHaveBeenCalled();
  });

  it("maps project access errors to 403", async () => {
    vi.mocked(createProject).mockRejectedValue(
      new WorkspaceAccessDeniedError(),
    );

    const response = await createProjectRoute(
      jsonRequest({ name: "Website Redesign" }),
      routeContext(),
    );

    expect(response.status).toBe(403);
  });

  it("maps project DAL validation errors to 400", async () => {
    vi.mocked(createProject).mockRejectedValue(
      new InvalidRequestError("Project details are invalid."),
    );

    const response = await createProjectRoute(
      jsonRequest({ name: "Website Redesign" }),
      routeContext(),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Project details are invalid.",
    });
  });
});

describe("Task API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns project tasks", async () => {
    const tasks = [{ id: "task-1", title: "Build the dashboard" }];
    vi.mocked(getProjectTasks).mockResolvedValue(tasks as never);

    const response = await getTasks(
      new Request("http://localhost/api/test"),
      routeContext(),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ tasks });
    expect(getProjectTasks).toHaveBeenCalledWith(
      "workspace-1",
      "project-1",
    );
  });

  it("creates a task", async () => {
    const task = { id: "task-1", title: "Build the dashboard" };
    vi.mocked(createTask).mockResolvedValue(task as never);

    const response = await createTaskRoute(
      jsonRequest({
        title: "Build the dashboard",
        status: "in_progress",
        priority: "high",
      }),
      routeContext(),
    );

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ task });
    expect(createTask).toHaveBeenCalledWith(
      "workspace-1",
      "project-1",
      {
        title: "Build the dashboard",
        status: "in_progress",
        priority: "high",
      },
    );
  });

  it("rejects unknown task properties", async () => {
    const response = await createTaskRoute(
      jsonRequest({
        title: "Build the dashboard",
        isAdmin: true,
      }),
      routeContext(),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid task details.",
    });
    expect(createTask).not.toHaveBeenCalled();
  });

  it("rejects invalid task status and priority values", async () => {
    const response = await createTaskRoute(
      jsonRequest({
        title: "Build the dashboard",
        status: "finished",
        priority: "critical",
      }),
      routeContext(),
    );

    expect(response.status).toBe(400);
    expect(createTask).not.toHaveBeenCalled();
  });

  it("maps task authentication errors to 401", async () => {
    vi.mocked(createTask).mockRejectedValue(
      new AuthenticationRequiredError(),
    );

    const response = await createTaskRoute(
      jsonRequest({ title: "Build the dashboard" }),
      routeContext(),
    );

    expect(response.status).toBe(401);
  });

  it("maps task access errors to 403", async () => {
    vi.mocked(createTask).mockRejectedValue(
      new WorkspaceAccessDeniedError(),
    );

    const response = await createTaskRoute(
      jsonRequest({ title: "Build the dashboard" }),
      routeContext(),
    );

    expect(response.status).toBe(403);
  });

  it("updates a task", async () => {
    const task = {
      id: "task-1",
      title: "Build the dashboard",
      status: "done",
    };

    vi.mocked(updateTask).mockResolvedValue(task as never);

    const response = await updateTaskRoute(
      jsonRequest({ status: "done" }, "PATCH"),
      routeContext(),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ task });
    expect(updateTask).toHaveBeenCalledWith(
      "workspace-1",
      "project-1",
      "task-1",
      { status: "done" },
    );
  });

  it("rejects empty task updates", async () => {
    const response = await updateTaskRoute(
      jsonRequest({}, "PATCH"),
      routeContext(),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "Invalid task update.",
    });
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("rejects unknown task update properties", async () => {
    const response = await updateTaskRoute(
      jsonRequest({
        status: "done",
        createdBy: "another-user",
      }, "PATCH"),
      routeContext(),
    );

    expect(response.status).toBe(400);
    expect(updateTask).not.toHaveBeenCalled();
  });

  it("maps task update access errors to 403", async () => {
    vi.mocked(updateTask).mockRejectedValue(
      new WorkspaceAccessDeniedError(),
    );

    const response = await updateTaskRoute(
      jsonRequest({ status: "done" }, "PATCH"),
      routeContext(),
    );

    expect(response.status).toBe(403);
  });
});