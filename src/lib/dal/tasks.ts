import "server-only";

import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";

import {
  projects,
  taskPriorityEnum,
  tasks,
  taskStatusEnum,
  workspaceMembers,
} from "@/db/schema";
import { requireUser } from "@/lib/dal/auth";
import {
  requireWorkspaceAccess,
  requireWorkspaceRole,
} from "@/lib/dal/workspaces";
import { db } from "@/lib/db";
import { InvalidRequestError, WorkspaceAccessDeniedError } from "@/lib/errors";

const idSchema = z.string().uuid();

const createTaskSchema = z.object({
  title: z.string().trim().min(2).max(200),
  description: z.string().trim().max(10000).optional(),
  status: z.enum(taskStatusEnum.enumValues).optional(),
  priority: z.enum(taskPriorityEnum.enumValues).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.iso.datetime({ offset: true }).nullable().optional(),
}).strict();

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  description: z.string().trim().max(10000).nullable().optional(),
  status: z.enum(taskStatusEnum.enumValues).optional(),
  priority: z.enum(taskPriorityEnum.enumValues).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.iso.datetime({ offset: true }).nullable().optional(),
}).strict().refine(
  (value) => Object.keys(value).length > 0,
  { message: "At least one task field must be provided." },
);

async function requireProjectInWorkspace(
  workspaceId: string,
  projectId: string,
) {
  const parsedWorkspaceId = idSchema.safeParse(workspaceId);
  const parsedProjectId = idSchema.safeParse(projectId);

  if (!parsedWorkspaceId.success || !parsedProjectId.success) {
    throw new InvalidRequestError("Valid workspace and project IDs are required.");
  }

  const workspace = await requireWorkspaceAccess(workspaceId);

  const [project] = await db
    .select({ id: projects.id })
    .from(projects)
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.workspaceId, workspace.id),
      ),
    )
    .limit(1);

  if (!project) {
    throw new WorkspaceAccessDeniedError();
  }

  return workspace;
}

async function validateAssignee(
  workspaceId: string,
  assigneeId: string | null | undefined,
) {
  if (assigneeId === undefined || assigneeId === null) {
    return;
  }

  const [membership] = await db
    .select({ userId: workspaceMembers.userId })
    .from(workspaceMembers)
    .where(
      and(
        eq(workspaceMembers.workspaceId, workspaceId),
        eq(workspaceMembers.userId, assigneeId),
      ),
    )
    .limit(1);

  if (!membership) {
    throw new InvalidRequestError("Assignee must be a member of this workspace.");
  }
}

export async function getProjectTasks(
  workspaceId: string,
  projectId: string,
) {
  const workspace = await requireProjectInWorkspace(workspaceId, projectId);

  return db
    .select({
      id: tasks.id,
      workspaceId: tasks.workspaceId,
      projectId: tasks.projectId,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      priority: tasks.priority,
      assigneeId: tasks.assigneeId,
      createdBy: tasks.createdBy,
      dueDate: tasks.dueDate,
      position: tasks.position,
      createdAt: tasks.createdAt,
      updatedAt: tasks.updatedAt,
    })
    .from(tasks)
    .where(
      and(
        eq(tasks.workspaceId, workspace.id),
        eq(tasks.projectId, projectId),
      ),
    )
    .orderBy(desc(tasks.createdAt));
}

export async function createTask(
  workspaceId: string,
  projectId: string,
  input: {
    title: string;
    description?: string;
    status?: (typeof taskStatusEnum.enumValues)[number];
    priority?: (typeof taskPriorityEnum.enumValues)[number];
    assigneeId?: string | null;
    dueDate?: string | null;
  },
) {
  const parsed = createTaskSchema.safeParse(input);

  if (!parsed.success) {
    throw new InvalidRequestError("Task details are invalid.");
  }

  const workspace = await requireWorkspaceRole(workspaceId, [
    "owner",
    "admin",
    "member",
  ]);

  await requireProjectInWorkspace(workspaceId, projectId);
  await validateAssignee(workspace.id, parsed.data.assigneeId);

  const user = await requireUser();

  const [task] = await db
    .insert(tasks)
    .values({
      workspaceId: workspace.id,
      projectId,
      title: parsed.data.title,
      description: parsed.data.description || null,
      status: parsed.data.status ?? "backlog",
      priority: parsed.data.priority ?? "medium",
      assigneeId: parsed.data.assigneeId ?? null,
      createdBy: user.id,
      dueDate: parsed.data.dueDate
        ? new Date(parsed.data.dueDate)
        : null,
    })
    .returning({
      id: tasks.id,
      workspaceId: tasks.workspaceId,
      projectId: tasks.projectId,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      priority: tasks.priority,
      assigneeId: tasks.assigneeId,
      createdBy: tasks.createdBy,
      dueDate: tasks.dueDate,
      position: tasks.position,
      createdAt: tasks.createdAt,
      updatedAt: tasks.updatedAt,
    });

  if (!task) {
    throw new Error("Task creation failed.");
  }

  return task;
}

export async function updateTask(
  workspaceId: string,
  projectId: string,
  taskId: string,
  input: {
    title?: string;
    description?: string | null;
    status?: (typeof taskStatusEnum.enumValues)[number];
    priority?: (typeof taskPriorityEnum.enumValues)[number];
    assigneeId?: string | null;
    dueDate?: string | null;
  },
) {
  const parsedTaskId = idSchema.safeParse(taskId);

  if (!parsedTaskId.success) {
    throw new InvalidRequestError("A valid task ID is required.");
  }

  const parsed = updateTaskSchema.safeParse(input);

  if (!parsed.success) {
    throw new InvalidRequestError("Task update details are invalid.");
  }

  const workspace = await requireWorkspaceRole(workspaceId, [
    "owner",
    "admin",
    "member",
  ]);

  await requireProjectInWorkspace(workspaceId, projectId);
  await validateAssignee(workspace.id, parsed.data.assigneeId);

  const changes = {
    ...parsed.data,
    dueDate:
      parsed.data.dueDate === undefined
        ? undefined
        : parsed.data.dueDate === null
          ? null
          : new Date(parsed.data.dueDate),
    updatedAt: new Date(),
  };

  const [task] = await db
    .update(tasks)
    .set(changes)
    .where(
      and(
        eq(tasks.id, taskId),
        eq(tasks.workspaceId, workspace.id),
        eq(tasks.projectId, projectId),
      ),
    )
    .returning({
      id: tasks.id,
      workspaceId: tasks.workspaceId,
      projectId: tasks.projectId,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      priority: tasks.priority,
      assigneeId: tasks.assigneeId,
      createdBy: tasks.createdBy,
      dueDate: tasks.dueDate,
      position: tasks.position,
      createdAt: tasks.createdAt,
      updatedAt: tasks.updatedAt,
    });

  if (!task) {
    throw new WorkspaceAccessDeniedError();
  }

  return task;
}