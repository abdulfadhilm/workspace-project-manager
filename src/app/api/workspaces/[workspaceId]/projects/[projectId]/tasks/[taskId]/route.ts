import { z } from "zod";

import { updateTask } from "@/lib/dal/tasks";
import {
  AuthenticationRequiredError,
  InvalidRequestError,
  WorkspaceAccessDeniedError,
} from "@/lib/errors";

const requestSchema = z.object({
  title: z.string().optional(),
  description: z.string().nullable().optional(),
  status: z.enum(["backlog", "todo", "in_progress", "in_review", "done"]).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  assigneeId: z.string().uuid().nullable().optional(),
  dueDate: z.string().nullable().optional(),
}).strict().refine(
  (value) => Object.keys(value).length > 0,
);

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
  params: Promise<{
    workspaceId: string;
    projectId: string;
    taskId: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { workspaceId, projectId, taskId } = await context.params;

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
      return Response.json({ error: "Invalid task update." }, { status: 400 });
    }

    const task = await updateTask(
      workspaceId,
      projectId,
      taskId,
      parsed.data,
    );

    return Response.json({ task });
  } catch (error) {
    return handleApiError(error);
  }
}