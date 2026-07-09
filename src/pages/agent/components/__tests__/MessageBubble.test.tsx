import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MessageBubble } from "../MessageBubble";

describe("MessageBubble", () => {
  it("renders user message", () => {
    render(
      <MessageBubble
        message={{
          id: "1",
          role: "user",
          content: "Hello",
          createdAt: "2026-07-09",
        }}
      />,
    );
    expect(screen.getByText("Hello")).toBeInTheDocument();
  });

  it("renders assistant markdown", () => {
    render(
      <MessageBubble
        message={{
          id: "1",
          role: "assistant",
          content: "# Title",
          createdAt: "2026-07-09",
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
  });
});
