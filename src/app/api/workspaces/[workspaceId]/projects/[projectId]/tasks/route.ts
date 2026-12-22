import { z } from "zod";

import { createTask, getProjectTasks } from "@/lib/dal/tasks";
import {
  AuthenticationRequiredError,
  InvalidRequestError,
  WorkspaceAccessDeniedError,
} from "@/lib/errors";

const requestSchema = z.object({
  title: z.string(),
  description: z.string().optional(),
  status: z.enum(["backlog", "todo", "in_progress", "in_review", "done"]).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.string().nullable().optional(),
}).strict();

function handleApiError(error: unknown) {
  if (error instanceof AuthenticationRequiredError) {
    return Response.json({ error: "Authentication required." }, { status: 401 });
  }

  if (error instanceof WorkspaceAccessDeniedError) {
    return Response.json({ error: "Workspace access denied." }, { status: 403 });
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
  params: Promise<{ workspaceId: string; projectId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { workspaceId, projectId } = await context.params;
    const projectTasks = await getProjectTasks(workspaceId, projectId);

    return Response.json({ tasks: projectTasks });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { workspaceId, projectId } = await context.params;

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must contain valid JSON." },
        { status: 400 },
      );
    }

    const parsed = requestSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json({ error: "Invalid task details." }, { status: 400 });
    }

    const task = await createTask(workspaceId, projectId, parsed.data);

    return Response.json({ task }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}