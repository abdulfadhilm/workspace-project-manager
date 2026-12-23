import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createWorkspace,
  getUserWorkspaces,
} from "@/lib/dal/workspaces";
import {
  AuthenticationRequiredError,
  InvalidRequestError,
  WorkspaceAccessDeniedError,
} from "@/lib/errors";
import { GET, POST } from "@/app/api/workspaces/route";

vi.mock("@/lib/dal/workspaces", () => ({
  createWorkspace: vi.fn(),
  getUserWorkspaces: vi.fn(),
}));

describe("GET /api/workspaces", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the authenticated user's workspaces", async () => {
    const workspaces = [
      { id: "workspace-1", name: "Engineering", role: "owner" },
    ];

    vi.mocked(getUserWorkspaces).mockResolvedValue(workspaces as never);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({ workspaces });
    expect(getUserWorkspaces).toHaveBeenCalledOnce();
  });

  it("returns 401 when authentication is required", async () => {
    vi.mocked(getUserWorkspaces).mockRejectedValue(
      new AuthenticationRequiredError(),
    );

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Authentication required." });
  });

  it("returns 403 when workspace access is denied", async () => {
    vi.mocked(getUserWorkspaces).mockRejectedValue(
      new WorkspaceAccessDeniedError(),
    );

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(403);
    expect(body).toEqual({ error: "Workspace access denied." });
  });

  it("does not expose unexpected internal errors", async () => {
    vi.mocked(getUserWorkspaces).mockRejectedValue(
      new Error("Internal database details"),
    );

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      error: "An unexpected error occurred.",
    });
    expect(JSON.stringify(body)).not.toContain("Internal database details");
  });
});

describe("POST /api/workspaces", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a workspace and returns 201", async () => {
    const workspace = {
      id: "workspace-1",
      name: "Engineering",
    };

    vi.mocked(createWorkspace).mockResolvedValue(workspace as never);

    const request = new Request("http://localhost/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Engineering",
        description: "Engineering workspace",
      }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body).toEqual({ workspace });
    expect(createWorkspace).toHaveBeenCalledWith({
      name: "Engineering",
      description: "Engineering workspace",
    });
  });

  it("rejects malformed JSON", async () => {
    const request = new Request("http://localhost/api/workspaces", {
      method: "POST",
      body: "{",
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: "Request body must contain valid JSON.",
    });
    expect(createWorkspace).not.toHaveBeenCalled();
  });

  it("rejects invalid workspace details", async () => {
    const request = new Request("http://localhost/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: 123 }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({ error: "Invalid workspace details." });
    expect(createWorkspace).not.toHaveBeenCalled();
  });

  it("does not forward unknown properties to the data-access layer", async () => {
    const workspace = { id: "workspace-1", name: "Engineering" };

    vi.mocked(createWorkspace).mockResolvedValue(workspace as never);

    const request = new Request("http://localhost/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Engineering",
        role: "owner",
        isAdmin: true,
      }),
    });

    const response = await POST(request);

    expect(response.status).toBe(201);
    expect(createWorkspace).toHaveBeenCalledWith({
      name: "Engineering",
      description: undefined,
    });
  });

  it("maps data-access validation errors to 400", async () => {
    vi.mocked(createWorkspace).mockRejectedValue(
      new InvalidRequestError("Workspace name is too short."),
    );

    const request = new Request("http://localhost/api/workspaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "A" }),
    });

    const response = await POST(request);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: "Workspace name is too short.",
    });
  });
});