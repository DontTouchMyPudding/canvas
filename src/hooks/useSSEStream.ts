import { useCallback, useRef, useState } from "react";

type ConnectionStatus = "idle" | "connecting" | "connected" | "closed";

export type SSEMessageType = "content" | "reasoning";

export interface SSEStreamOptions {
  url: string;
  body: string;
  headers?: Record<string, string>;
  onMessage: (chunk: string, type: SSEMessageType) => void;
  onError?: (error: Error) => void;
  onDone?: () => void;
}

export const useSSEStream = () => {
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const abortRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("closed");
  }, []);

  const start = useCallback(
    async (options: SSEStreamOptions) => {
      stop();
      setStatus("connecting");
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch(options.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token") ?? "tourist"}`,
            ...options.headers,
          },
          body: options.body,
          signal: controller.signal,
        });

        if (response.status === 401 || response.status === 403) {
          stop();
          options.onError?.(new Error(`Unauthorized: ${response.status}`));
          return;
        }

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        setStatus("connected");
        const reader = response.body?.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        if (!reader) return;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const data = line.replace(/^data:\s*/, "");
            if (data === "[DONE]") {
              options.onDone?.();
              stop();
              return;
            }
            try {
              const parsed = JSON.parse(data) as { v?: string; t?: string };
              const type: SSEMessageType = parsed.t === "reasoning" ? "reasoning" : "content";
              options.onMessage(parsed.v ?? "", type);
            } catch {
              options.onMessage(data, "content");
            }
          }
        }

        options.onDone?.();
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        options.onError?.(err as Error);
      } finally {
        setStatus("closed");
      }
    },
    [stop],
  );

  return {
    start,
    stop,
    status,
    isStreaming: status === "connecting" || status === "connected",
  };
};
