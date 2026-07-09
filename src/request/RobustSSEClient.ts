interface SSEOptions {
  url: string;
  method?: string;
  body?: string;
  maxRetry?: number;
  retryDelay?: number;
  headers?: Record<string, string>;
  onMessage?: (data: Record<string, string>) => void;
  onError?: (err: unknown) => void;
  onStatusChange?: (status: ConnectionStatus) => void;
}

type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "closed";

class RobustSSEClient {
  private retryCount: number = 0;
  private opts: SSEOptions;
  private isClosed: boolean = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private abortController?: AbortController;

  constructor(options: SSEOptions) {
    this.opts = {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      maxRetry: 5,
      retryDelay: 3000,
      ...options,
    };
    this.connect();
  }

  private async readableStream(response: Response) {
    const reader = response.body?.getReader();
    if (!reader) return;
    const textDecoder = new TextDecoder("utf-8");
    let buf = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        this.close();
        break;
      }
      buf += textDecoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data")) continue;
        if (line.endsWith("[DONE]")) {
          this.close();
          return;
        }
        this.opts.onMessage?.(JSON.parse(line.replace(/^(data:)/, "")));
      }
    }
  }

  private async connect() {
    if (this.isClosed) return;
    this.retryCount += 1;
    this.setStatus(this.retryCount > 1 ? "reconnecting" : "connecting");
    const url = new URL(this.opts.url, location.href);
    try {
      this.abortController = new AbortController();
      const response = await fetch(url, {
        method: this.opts.method,
        headers: this.opts.headers,
        body: this.opts.body,
        signal: this.abortController.signal,
      });
      if (response.status === 403 || response.status === 401) {
        // 403鉴权问题,不要重试
        this.close();
        return;
      }
      if (!response.ok) throw Error("connect error");
      this.retryCount = 0;
      this.setStatus("connected");
      await this.readableStream(response);
    } catch (err) {
      if ((err as Record<string, string>).name === "AbortError") return;
      this.opts.onError?.(err);
      this.reconnect();
    }
  }

  private reconnect() {
    if (this.retryCount >= (this.opts.maxRetry ?? 3)) {
      this.close();
      return;
    }
    this.reconnectTimer = setTimeout(() => {
      this.setStatus("reconnecting");
      this.connect();
    }, this.opts.retryDelay);
  }

  close() {
    this.abortController?.abort();
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.isClosed = true;
    this.setStatus("closed");
  }

  private setStatus(status: ConnectionStatus) {
    this.opts.onStatusChange?.(status);
  }
}

export default RobustSSEClient;
