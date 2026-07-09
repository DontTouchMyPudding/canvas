import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useSSEStream } from "../useSSEStream";

describe("useSSEStream", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("should accumulate chunks and call onDone", async () => {
    const chunks: string[] = [];
    const onDone = vi.fn();

    const mockReader = {
      read: vi
        .fn()
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: {"chunk":"hello"}\n\n'),
        })
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode("data: [DONE]\n\n"),
        })
        .mockResolvedValueOnce({ done: true, value: undefined }),
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: { getReader: () => mockReader },
    });

    const { result } = renderHook(() => useSSEStream());

    act(() => {
      result.current.start({
        url: "/api/agent/chat",
        body: JSON.stringify({ messages: [] }),
        onMessage: (chunk) => chunks.push(chunk),
        onDone,
      });
    });

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(chunks).toEqual(["hello"]);
  });
});
