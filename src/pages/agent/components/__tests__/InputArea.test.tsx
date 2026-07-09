import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InputArea } from "../InputArea";

describe("InputArea", () => {
  it("sends message on Enter", async () => {
    const onSend = vi.fn();
    render(<InputArea onSend={onSend} isStreaming={false} onStop={vi.fn()} />);

    const input = screen.getByPlaceholderText("有问题尽管问我…");
    await userEvent.type(input, "Hello");
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    expect(onSend).toHaveBeenCalledWith("Hello", []);
  });

  it("does not send empty message", async () => {
    const onSend = vi.fn();
    render(<InputArea onSend={onSend} isStreaming={false} onStop={vi.fn()} />);

    const input = screen.getByPlaceholderText("有问题尽管问我…");
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    expect(onSend).not.toHaveBeenCalled();
  });
});
