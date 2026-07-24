import { useEffect, useRef } from "react";
import type { HashWorkerInput, HashWorkerOutput, HashWorkerError } from "./hash.worker";

interface PendingRequest {
  resolve: (hashes: string[]) => void;
  reject: (error: Error) => void;
  results: string[];
  received: number;
}

export const useHashWorker = () => {
  const workerRef = useRef<Worker | null>(null);
  const requestIdRef = useRef(0);
  const pendingRef = useRef<Map<number, PendingRequest>>(new Map());

  useEffect(() => {
    workerRef.current = new Worker(
      new URL("./hash.worker.ts", import.meta.url),
      { type: "module" },
    );

    const worker = workerRef.current;

    const handleMessage = (
      event: MessageEvent<HashWorkerOutput | HashWorkerError>,
    ) => {
      const data = event.data;
      const pending = pendingRef.current.get(data.requestId);
      if (!pending) {
        return;
      }

      if ("error" in data) {
        pending.reject(new Error(`Chunk ${data.index} failed: ${data.error}`));
        pendingRef.current.delete(data.requestId);
        return;
      }

      const { index, hash } = data;
      pending.results[index] = hash;
      pending.received += 1;
      if (pending.received === pending.results.length) {
        pending.resolve(pending.results);
        pendingRef.current.delete(data.requestId);
      }
    };

    const handleMessageError = () => {
      terminateAllPending(new Error("Worker message error"));
    };

    const handleError = (event: ErrorEvent) => {
      event.preventDefault();
      terminateAllPending(new Error("Worker error"));
    };

    const terminateAllPending = (error: Error) => {
      pendingRef.current.forEach((pending) => pending.reject(error));
      pendingRef.current.clear();
      workerRef.current?.terminate();
      workerRef.current = null;
    };

    worker.addEventListener("message", handleMessage);
    worker.addEventListener("messageerror", handleMessageError);
    worker.addEventListener("error", handleError);

    return () => {
      worker.removeEventListener("message", handleMessage);
      worker.removeEventListener("messageerror", handleMessageError);
      worker.removeEventListener("error", handleError);
      terminateAllPending(new Error("Worker terminated during unmount"));
    };
  }, []);

  const computeHashes = (chunks: Blob[]): Promise<string[]> => {
    return new Promise((resolve, reject) => {
      const worker = workerRef.current;
      if (!worker) {
        reject(new Error("Worker not ready"));
        return;
      }

      const requestId = requestIdRef.current++;
      const results: string[] = new Array(chunks.length);

      pendingRef.current.set(requestId, {
        resolve,
        reject,
        results,
        received: 0,
      });

      chunks.forEach((chunk, index) => {
        worker.postMessage({ requestId, index, chunk } satisfies HashWorkerInput);
      });
    });
  };

  return { computeHashes };
};
