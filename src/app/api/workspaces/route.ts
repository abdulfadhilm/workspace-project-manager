import {
  AuthenticationRequiredError,
  InvalidRequestError,
  WorkspaceAccessDeniedError,
} from "@/lib/errors";
import {
  createWorkspace,
  getUserWorkspaces,
} from "@/lib/dal/workspaces";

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
    return Response.json(
      { error: error.message },
      { status: 400 },
    );
  }

  return Response.json(
    { error: "An unexpected error occurred." },
    { status: 500 },
  );
}

export async function GET() {
  try {
    const workspaces = await getUserWorkspaces();

    return Response.json({ workspaces });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must contain valid JSON." },
        { status: 400 },
      );
    }

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return Response.json(
        { error: "Invalid workspace details." },
        { status: 400 },
      );
    }

    const input = body as Record<string, unknown>;

    if (
      typeof input.name !== "string" ||
      (
        input.description !== undefined &&
        typeof input.description !== "string"
      )
    ) {
      return Response.json(
        { error: "Invalid workspace details." },
        { status: 400 },
      );
    }

    const workspace = await createWorkspace({
      name: input.name,
      description: input.description as string | undefined,
    });

    return Response.json({ workspace }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}