import { z } from "zod";

import {
  AuthenticationRequiredError,
  InvalidRequestError,
  WorkspaceAccessDeniedError,
} from "@/lib/errors";
import { createProject, getWorkspaceProjects } from "@/lib/dal/projects";

const projectRequestSchema = z
  .object({
    name: z.string(),
    description: z.string().optional(),
    status: z.enum(["active", "completed", "archived"]).optional(),
    deadline: z.string().optional(),
  })
  .strict();

function handleApiError(error: unknown) {
  if (error instanceof AuthenticationRequiredError) {
    return Response.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  if (error instanceof WorkspaceAccessDeniedError) {
    return Response.json(
      { error: "Workspace access denied." },
      { status: 403 },
    );
  }

  if (error instanceof InvalidRequestError) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  return Response.json(
    { error: "An unexpected error occurred." },
    { status: 500 },
  );
}

type RouteContext = {
  params: Promise<{ workspaceId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { workspaceId } = await context.params;
    const projects = await getWorkspaceProjects(workspaceId);

    return Response.json({ projects });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { workspaceId } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must contain valid JSON." },
        { status: 400 },
      );
    }

    const parsed = projectRequestSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { error: "Invalid project details." },
        { status: 400 },
      );
    }

    const project = await createProject(workspaceId, parsed.data);

    return Response.json({ project }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
