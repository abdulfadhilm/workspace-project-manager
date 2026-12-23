import { randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eq, inArray } from "drizzle-orm";

import { db } from "@/lib/db";
import {
  users,
  workspaceMembers,
  workspaces,
} from "@/db/schema";
import { requireUser } from "@/lib/dal/auth";
import { createWorkspace, getUserWorkspaces, getWorkspaceAccess } from "@/lib/dal/workspaces";
import { createProject } from "@/lib/dal/projects";
import { createTask } from "@/lib/dal/tasks";
import { WorkspaceAccessDeniedError, InvalidRequestError } from "@/lib/errors";

vi.mock("@/lib/dal/auth", () => ({
  requireUser: vi.fn(),
}));

const createdUserIds: string[] = [];
const createdWorkspaceIds: string[] = [];

async function createTestUser() {
  const id = randomUUID();

  const [user] = await db
    .insert(users)
    .values({
      id,
      name: "Integration Test User",
      email: `integration-${id}@example.invalid`,
      emailVerified: true,
    })
    .returning();

  if (!user) {
    throw new Error("Test user creation failed.");
  }

  createdUserIds.push(user.id);
  return user;
}

async function createTestWorkspace(ownerId: string) {
  const id = randomUUID();

  const [workspace] = await db
    .insert(workspaces)
    .values({
      id,
      name: "Integration Workspace",
      slug: `integration-${id}`,
    })
    .returning();

  if (!workspace) {
    throw new Error("Test workspace creation failed.");
  }

  createdWorkspaceIds.push(workspace.id);

  await db.insert(workspaceMembers).values({
    workspaceId: workspace.id,
    userId: ownerId,
    role: "owner",
  });

  return workspace;
}

describe("Database-backed data access", () => {
  let currentUser: Awaited<ReturnType<typeof createTestUser>>;

  beforeEach(async () => {
    currentUser = await createTestUser();
    vi.mocked(requireUser).mockResolvedValue(currentUser as never);
  });

  afterEach(async () => {
    if (createdWorkspaceIds.length > 0) {
      await db.delete(workspaces).where(
        inArray(workspaces.id, [...createdWorkspaceIds]),
      );
      createdWorkspaceIds.length = 0;
    }

    if (createdUserIds.length > 0) {
      await db.delete(users).where(
        inArray(users.id, [...createdUserIds]),
      );
      createdUserIds.length = 0;
    }
  });

  it("creates a workspace and assigns its creator the owner role", async () => {
    const workspace = await createWorkspace({
      name: "Integration Workspace",
      description: "Database integration test",
    });

    createdWorkspaceIds.push(workspace.id);

    expect(workspace.role).toBe("owner");

    const access = await getWorkspaceAccess(workspace.id);

    expect(access?.id).toBe(workspace.id);
    expect(access?.role).toBe("owner");

    const memberships = await db
      .select()
      .from(workspaceMembers)
      .where(eq(workspaceMembers.workspaceId, workspace.id));

    expect(memberships).toHaveLength(1);
    expect(memberships[0]?.userId).toBe(currentUser.id);
    expect(memberships[0]?.role).toBe("owner");
  });

  it("returns only workspaces belonging to the current user", async () => {
    const ownWorkspace = await createTestWorkspace(currentUser.id);
    const otherUser = await createTestUser();
    await createTestWorkspace(otherUser.id);

    const result = await getUserWorkspaces();

    expect(result.map((workspace) => workspace.id)).toContain(ownWorkspace.id);
    expect(result).toHaveLength(1);
  });

  it("prevents viewers from creating projects", async () => {
    const workspace = await createTestWorkspace(currentUser.id);

    await db
      .update(workspaceMembers)
      .set({ role: "viewer" })
      .where(eq(workspaceMembers.workspaceId, workspace.id));

    await expect(
      createProject(workspace.id, { name: "Forbidden Project" }),
    ).rejects.toBeInstanceOf(WorkspaceAccessDeniedError);
  });

  it("allows members to create projects and tasks", async () => {
    const workspace = await createTestWorkspace(currentUser.id);
    const assignee = await createTestUser();

    await db.insert(workspaceMembers).values({
      workspaceId: workspace.id,
      userId: assignee.id,
      role: "member",
    });

    await db
      .update(workspaceMembers)
      .set({ role: "member" })
      .where(eq(workspaceMembers.workspaceId, workspace.id));

    const project = await createProject(workspace.id, {
      name: "Integration Project",
    });

    const task = await createTask(workspace.id, project.id, {
      title: "Integration Task",
      assigneeId: assignee.id,
      priority: "high",
    });

    expect(project.workspaceId).toBe(workspace.id);
    expect(task.projectId).toBe(project.id);
    expect(task.workspaceId).toBe(workspace.id);
    expect(task.assigneeId).toBe(assignee.id);
  });

  it("rejects task assignments to users outside the workspace", async () => {
    const workspace = await createTestWorkspace(currentUser.id);
    const project = await createProject(workspace.id, {
      name: "Assignment Test Project",
    });
    const outsider = await createTestUser();

    await expect(
      createTask(workspace.id, project.id, {
        title: "Invalid Assignment",
        assigneeId: outsider.id,
      }),
    ).rejects.toBeInstanceOf(InvalidRequestError);
  });
});

afterAll(async () => {
  await db.$client.end();
});
