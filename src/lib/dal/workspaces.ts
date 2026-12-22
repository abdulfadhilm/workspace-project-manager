import "server-only";

import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { z } from "zod";

import {
  workspaceMembers,
  workspaceRoleEnum,
  workspaces,
} from "@/db/schema";
import { db } from "@/lib/db";
import {
  InvalidRequestError,
  WorkspaceAccessDeniedError,
} from "@/lib/errors";
import { requireUser } from "@/lib/dal/auth";

export type WorkspaceRole = (typeof workspaceRoleEnum.enumValues)[number];

const workspaceIdSchema = z.string().uuid();

const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).optional(),
});

export async function getUserWorkspaces() {
  const user = await requireUser();

  return db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      description: workspaces.description,
      role: workspaceMembers.role,
      joinedAt: workspaceMembers.joinedAt,
    })
    .from(workspaceMembers)
    .innerJoin(
      workspaces,
      eq(workspaces.id, workspaceMembers.workspaceId),
    )
    .where(eq(workspaceMembers.userId, user.id))
    .orderBy(workspaceMembers.joinedAt);
}

export async function createWorkspace(input: {
  name: string;
  description?: string;
}) {
  const parsed = createWorkspaceSchema.safeParse(input);

  if (!parsed.success) {
    throw new InvalidRequestError("Workspace details are invalid.");
  }

  const user = await requireUser();

  const baseSlug = parsed.data.name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

  if (!baseSlug) {
    throw new InvalidRequestError("Workspace name must contain letters or numbers.");
  }

  const slug = `${baseSlug}-${randomUUID().slice(0, 8)}`;

  return db.transaction(async (tx) => {
    const [workspace] = await tx
      .insert(workspaces)
      .values({
        name: parsed.data.name,
        description: parsed.data.description || null,
        slug,
      })
      .returning({
        id: workspaces.id,
        name: workspaces.name,
        slug: workspaces.slug,
        description: workspaces.description,
        createdAt: workspaces.createdAt,
      });

    if (!workspace) {
      throw new Error("Workspace creation failed.");
    }

    await tx.insert(workspaceMembers).values({
      workspaceId: workspace.id,
      userId: user.id,
      role: "owner",
    });

    return {
      ...workspace,
      role: "owner" as const,
    };
  });
}

export async function getWorkspaceAccess(workspaceId: string) {
  const parsedId = workspaceIdSchema.safeParse(workspaceId);

  if (!parsedId.success) {
    throw new InvalidRequestError("A valid workspace ID is required.");
  }

  const user = await requireUser();

  const [workspace] = await db
    .select({
      id: workspaces.id,
      name: workspaces.name,
      slug: workspaces.slug,
      description: workspaces.description,
      role: workspaceMembers.role,
    })
    .from(workspaces)
    .innerJoin(
      workspaceMembers,
      and(
        eq(workspaceMembers.workspaceId, workspaces.id),
        eq(workspaceMembers.userId, user.id),
      ),
    )
    .where(eq(workspaces.id, parsedId.data))
    .limit(1);

  return workspace ?? null;
}

export async function requireWorkspaceAccess(workspaceId: string) {
  const workspace = await getWorkspaceAccess(workspaceId);

  if (!workspace) {
    throw new WorkspaceAccessDeniedError();
  }

  return workspace;
}

export async function requireWorkspaceRole(
  workspaceId: string,
  allowedRoles: readonly WorkspaceRole[],
) {
  const workspace = await requireWorkspaceAccess(workspaceId);

  if (!allowedRoles.includes(workspace.role)) {
    throw new WorkspaceAccessDeniedError();
  }

  return workspace;
}