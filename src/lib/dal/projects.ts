import "server-only";

import { desc, eq } from "drizzle-orm";
import { z } from "zod";

import { projects, projectStatusEnum } from "@/db/schema";
import { db } from "@/lib/db";
import { InvalidRequestError } from "@/lib/errors";
import {
  requireWorkspaceAccess,
  requireWorkspaceRole,
} from "@/lib/dal/workspaces";
import { requireUser } from "@/lib/dal/auth";

const projectIdSchema = z.string().uuid();

const createProjectSchema = z.object({
  name: z.string().trim().min(2).max(160),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(projectStatusEnum.enumValues).optional(),
  deadline: z.iso.datetime({ offset: true }).optional(),
});

export async function getWorkspaceProjects(workspaceId: string) {
  const workspace = await requireWorkspaceAccess(workspaceId);

  return db
    .select({
      id: projects.id,
      workspaceId: projects.workspaceId,
      name: projects.name,
      description: projects.description,
      status: projects.status,
      deadline: projects.deadline,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
    })
    .from(projects)
    .where(eq(projects.workspaceId, workspace.id))
    .orderBy(desc(projects.createdAt));
}

export async function createProject(
  workspaceId: string,
  input: {
    name: string;
    description?: string;
    status?: (typeof projectStatusEnum.enumValues)[number];
    deadline?: string;
  },
) {
  const parsedWorkspaceId = projectIdSchema.safeParse(workspaceId);

  if (!parsedWorkspaceId.success) {
    throw new InvalidRequestError("A valid workspace ID is required.");
  }

  const parsedInput = createProjectSchema.safeParse(input);

  if (!parsedInput.success) {
    throw new InvalidRequestError("Project details are invalid.");
  }

  const workspace = await requireWorkspaceRole(workspaceId, [
    "owner",
    "admin",
    "member",
  ]);

  const [project] = await db
    .insert(projects)
    .values({
      workspaceId: workspace.id,
      name: parsedInput.data.name,
      description: parsedInput.data.description || null,
      status: parsedInput.data.status ?? "active",
      deadline: parsedInput.data.deadline
        ? new Date(parsedInput.data.deadline)
        : null,
      createdBy: (await requireUser()).id,
    })
    .returning({
      id: projects.id,
      workspaceId: projects.workspaceId,
      name: projects.name,
      description: projects.description,
      status: projects.status,
      deadline: projects.deadline,
      createdAt: projects.createdAt,
      updatedAt: projects.updatedAt,
    });

  if (!project) {
    throw new Error("Project creation failed.");
  }

  return project;
}