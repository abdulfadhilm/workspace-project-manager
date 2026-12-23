/** @vitest-environment jsdom */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";

import Home from "@/app/page";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
    href: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("home page", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("shows the sign-in screen when no user session exists", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(null));

    render(<Home />);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Work better, together.",
      }),
    ).toBeTruthy();

    expect(screen.getByLabelText("Email address")).toBeTruthy();
    expect(screen.getByLabelText("Password")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeTruthy();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/get-session");
  });

  it("shows workspace, project and task data for an authenticated user", async () => {
    const user = {
      id: "user-1",
      name: "Test User",
      email: "test@example.com",
    };

    const workspace = {
      id: "workspace-1",
      name: "Engineering",
      role: "owner",
    };

    const project = {
      id: "project-1",
      name: "Website Redesign",
      status: "active",
      description: "Redesign the company website.",
    };

    const task = {
      id: "task-123456",
      title: "Build the dashboard",
      description: "Create the initial dashboard layout.",
      status: "in_progress",
      priority: "high",
      assigneeId: null,
      dueDate: null,
    };

    fetchMock
      .mockResolvedValueOnce(jsonResponse({ user }))
      .mockResolvedValueOnce(jsonResponse({ workspaces: [workspace] }))
      .mockResolvedValueOnce(jsonResponse({ projects: [project] }))
      .mockResolvedValueOnce(jsonResponse({ tasks: [task] }));

    render(<Home />);

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Website Redesign",
      }),
    ).toBeTruthy();

    expect(screen.getByText("Test User")).toBeTruthy();
    expect(screen.getByText("test@example.com")).toBeTruthy();
    expect(screen.getByRole("option", { name: "Engineering" })).toBeTruthy();
    expect(await screen.findByText("Build the dashboard")).toBeTruthy();
    const taskStatus = screen.getByRole("combobox", {
      name: "Change status for Build the dashboard",
    }) as HTMLSelectElement;

    expect(taskStatus.value).toBe("in_progress");

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(4);
    });
  });
});