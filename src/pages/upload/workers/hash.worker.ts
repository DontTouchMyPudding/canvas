export interface HashWorkerInput {
  requestId: number;
  index: number;
  chunk: Blob;
}

export interface HashWorkerOutput {
  requestId: number;
  index: number;
  hash: string;
}

export interface HashWorkerError {
  requestId: number;
  index: number;
  error: string;
}

const computeHash = async (chunk: Blob): Promise<string> => {
  const buffer = await chunk.arrayBuffer();
  const digest = await crypto.subtle.digest("SHA-256", buffer);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
};

self.onmessage = async (event: MessageEvent<HashWorkerInput>) => {
  const { requestId, index, chunk } = event.data;
  try {
    const hash = await computeHash(chunk);
    self.postMessage({ requestId, index, hash } satisfies HashWorkerOutput);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Hash computation failed";
    self.postMessage({ requestId, index, error: message } satisfies HashWorkerError);
  }
};

export {};
