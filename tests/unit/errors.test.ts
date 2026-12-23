import { describe, expect, it } from "vitest";

import {
  AuthenticationRequiredError,
  InvalidRequestError,
  WorkspaceAccessDeniedError,
} from "@/lib/errors";

describe("application errors", () => {
  it("creates an authentication error with HTTP status 401", () => {
    const error = new AuthenticationRequiredError();

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("AuthenticationRequiredError");
    expect(error.message).toBe("Authentication is required.");
    expect(error.status).toBe(401);
  });

  it("creates an access-denied error with HTTP status 403", () => {
    const error = new WorkspaceAccessDeniedError();

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("WorkspaceAccessDeniedError");
    expect(error.message).toBe(
      "You do not have permission to access this workspace.",
    );
    expect(error.status).toBe(403);
  });

  it("creates an invalid-request error with HTTP status 400", () => {
    const error = new InvalidRequestError("Invalid project name.");

    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe("InvalidRequestError");
    expect(error.message).toBe("Invalid project name.");
    expect(error.status).toBe(400);
  });
});