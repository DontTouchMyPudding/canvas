import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { Provider } from "jotai";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useConversations } from "../useConversations";
import * as agentApi from "../../api/agent";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={queryClient}>
    <Provider>{children}</Provider>
  </QueryClientProvider>
);

describe("useConversations", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    queryClient.clear();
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

    const created = await result.current.create("New");
    await waitFor(() => expect(result.current.conversations).toHaveLength(1));
    expect(created.data.id).toBe("2");
  });

  it("deletes a conversation", async () => {
    vi.spyOn(agentApi, "fetchConversations").mockResolvedValue({
      code: 0,
      data: [{ id: "3", title: "ToDelete", updatedAt: "2026-07-09", messageCount: 0 }],
      msg: "ok",
    });
    vi.spyOn(agentApi, "deleteConversation").mockResolvedValue({
      code: 0,
      data: null,
      msg: "ok",
    });

    const { result } = renderHook(() => useConversations(), { wrapper });
    await waitFor(() => expect(result.current.conversations).toHaveLength(1));

    await result.current.remove("3");
    await waitFor(() => expect(result.current.conversations).toHaveLength(0));
  });
});
