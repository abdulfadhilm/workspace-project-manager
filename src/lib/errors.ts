export class AuthenticationRequiredError extends Error {
  readonly status = 401;

  constructor() {
    super("Authentication is required.");
    this.name = "AuthenticationRequiredError";
  }
}

export class WorkspaceAccessDeniedError extends Error {
  readonly status = 403;

  constructor() {
    super("You do not have permission to access this workspace.");
    this.name = "WorkspaceAccessDeniedError";
  }
}

export class InvalidRequestError extends Error {
  readonly status = 400;

  constructor(message: string) {
    super(message);
    this.name = "InvalidRequestError";
  }
}