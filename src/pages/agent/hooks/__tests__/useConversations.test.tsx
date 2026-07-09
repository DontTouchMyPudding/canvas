import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { Provider } from "jotai";
import { useConversations } from "../useConversations";
import * as agentApi from "../../api/agent";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <Provider>{children}</Provider>
);

describe("useConversations", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("loads conversations on mount", async () => {
    vi.spyOn(agentApi, "fetchConversations").mockResolvedValue({
      code: 0,
      data: [{ id: "1", title: "Test", updatedAt: "2026-07-09", messageCount: 0 }],
      msg: "ok",
    });

    const { result } = renderHook(() => useConversations(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.conversations).toHaveLength(1);
    expect(result.current.currentId).toBe("1");
  });

  it("creates a new conversation", async () => {
    vi.spyOn(agentApi, "fetchConversations").mockResolvedValue({
      code: 0,
      data: [],
      msg: "ok",
    });
    vi.spyOn(agentApi, "createConversation").mockResolvedValue({
      code: 0,
      data: { id: "2", title: "New", updatedAt: "2026-07-09", messageCount: 0 },
      msg: "ok",
    });

    const { result } = renderHook(() => useConversations(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await result.current.create("New");
    await waitFor(() => expect(result.current.conversations).toHaveLength(1));
    expect(result.current.currentId).toBe("2");
  });
});
