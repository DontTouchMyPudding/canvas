import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createSession, uploadChunk, assembleUpload } from "../api/upload";
import { useHashWorker } from "../workers/useHashWorker";
import type {
  ChunkStatus,
  PersistedUploadState,
  UploadState,
} from "../types/upload";

const CHUNK_SIZE = 5 * 1024 * 1024;
const CONCURRENCY = 5;
const STORAGE_KEY = (id: string) => `chunked-upload:${id}`;

const calculateProgress = (statuses: ChunkStatus[]) => {
  if (statuses.length === 0) return 0;
  const completed = statuses.filter((s) => s === "success").length;
  return Math.round((completed / statuses.length) * 100);
};

const getFileKey = (file: File | null) =>
  file ? `${file.name}-${file.size}-${file.lastModified}-${file.type}` : "";

const isValidPersistedState = (p: PersistedUploadState) =>
  p.totalChunks > 0 &&
  p.chunkStatuses.length === p.totalChunks &&
  p.chunkHashes.length === p.totalChunks;

const loadPersistedUploads = (): PersistedUploadState[] => {
  const prefix = "chunked-upload:";
  const uploads: PersistedUploadState[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key?.startsWith(prefix)) continue;
    const raw = localStorage.getItem(key);
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as PersistedUploadState;
      if (isValidPersistedState(parsed)) {
        uploads.push(parsed);
      }
    } catch {
      // ignore malformed entries
    }
  }
  return uploads;
};

const findMatchingPersistedUpload = (
  file: File,
): PersistedUploadState | null => {
  const uploads = loadPersistedUploads();
  return (
    uploads.find(
      (u) =>
        u.fileName === file.name &&
        u.totalSize === file.size &&
        u.contentType === file.type &&
        u.lastModified === file.lastModified,
    ) ?? null
  );
};

interface Options {
  concurrency?: number;
}

export const useChunkedUpload = (file: File | null, options: Options = {}) => {
  const { computeHashes } = useHashWorker();
  const concurrency = options.concurrency ?? CONCURRENCY;

  const [state, setState] = useState<UploadState>(() => ({
    uploadId: "",
    totalChunks: 0,
    chunkStatuses: [],
    progress: 0,
    status: "idle",
  }));

  const abortControllersRef = useRef<AbortController[]>([]);
  const isRunningRef = useRef(false);
  const hashesRef = useRef<string[]>([]);
  const fileKeyRef = useRef<string>("");

  const restoreState = useCallback((persisted: PersistedUploadState) => {
    hashesRef.current = persisted.chunkHashes;
    setState({
      uploadId: persisted.uploadId,
      totalChunks: persisted.totalChunks,
      chunkStatuses: persisted.chunkStatuses,
      progress: calculateProgress(persisted.chunkStatuses),
      status: "paused",
    });
  }, []);

  useEffect(() => {
    const nextKey = getFileKey(file);
    if (nextKey === fileKeyRef.current) return;
    fileKeyRef.current = nextKey;
    abortControllersRef.current.forEach((c) => c.abort());
    abortControllersRef.current = [];
    isRunningRef.current = false;

    if (file) {
      const persisted = findMatchingPersistedUpload(file);
      if (persisted) {
        restoreState(persisted);
        return;
      }
    }

    hashesRef.current = [];
    setState({
      uploadId: "",
      totalChunks: 0,
      chunkStatuses: [],
      progress: 0,
      status: "idle",
    });
  }, [file, restoreState]);

  useEffect(() => {
    if (!state.uploadId || state.status === "completed") return;
    const persisted: PersistedUploadState = {
      uploadId: state.uploadId,
      fileName: file?.name ?? "",
      contentType: file?.type ?? "",
      totalSize: file?.size ?? 0,
      lastModified: file?.lastModified ?? 0,
      totalChunks: state.totalChunks,
      chunkStatuses: state.chunkStatuses,
      chunkHashes: hashesRef.current,
    };
    localStorage.setItem(STORAGE_KEY(state.uploadId), JSON.stringify(persisted));
  }, [state.uploadId, state.totalChunks, state.chunkStatuses, state.status, file]);

  const persistedUploads = useMemo(
    () => loadPersistedUploads(),
    [state.uploadId, state.status],
  );

  const restoreUpload = useCallback(
    (uploadId: string) => {
      if (!file) return;
      const raw = localStorage.getItem(STORAGE_KEY(uploadId));
      if (!raw) return;
      try {
        const parsed: PersistedUploadState = JSON.parse(raw);
        if (
          isValidPersistedState(parsed) &&
          parsed.fileName === file.name &&
          parsed.totalSize === file.size &&
          parsed.contentType === file.type &&
          parsed.lastModified === file.lastModified
        ) {
          restoreState(parsed);
        }
      } catch {
        // ignore malformed entries
      }
    },
    [file, restoreState],
  );

  const updateChunkStatus = (index: number, status: ChunkStatus) => {
    setState((prev) => {
      if (index < 0 || index >= prev.totalChunks) return prev;
      const statuses = [...prev.chunkStatuses];
      statuses[index] = status;
      return {
        ...prev,
        chunkStatuses: statuses,
        progress: calculateProgress(statuses),
      };
    });
  };

  const uploadSingleChunk = async (
    uploadId: string,
    index: number,
    chunk: Blob,
  ): Promise<{ ok: boolean; error?: unknown }> => {
    const controller = new AbortController();
    abortControllersRef.current.push(controller);
    try {
      updateChunkStatus(index, "uploading");
      await uploadChunk(
        uploadId,
        index,
        chunk,
        hashesRef.current[index],
        controller.signal,
      );
      updateChunkStatus(index, "success");
      return { ok: true };
    } catch (error) {
      if ((error as Error).name === "AbortError") {
        updateChunkStatus(index, "pending");
        return { ok: false };
      }
      updateChunkStatus(index, "failed");
      return { ok: false, error };
    } finally {
      abortControllersRef.current = abortControllersRef.current.filter(
        (c) => c !== controller,
      );
    }
  };

  const runUpload = async () => {
    if (!file || isRunningRef.current) return;
    isRunningRef.current = true;
    setState((prev) => ({ ...prev, status: "running" }));

    try {
      let uploadId = state.uploadId;
      let totalChunks = state.totalChunks;
      let statuses = [...state.chunkStatuses];

      if (!uploadId) {
        uploadId = crypto.randomUUID();
        totalChunks = Math.ceil(file.size / CHUNK_SIZE);
        statuses = Array.from({ length: totalChunks }, () => "pending");
        const chunks: Blob[] = [];
        for (let i = 0; i < totalChunks; i += 1) {
          chunks.push(file.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
        }
        hashesRef.current = await computeHashes(chunks);
        await createSession({
          uploadId,
          fileName: file.name,
          totalSize: file.size,
          totalChunks,
          contentType: file.type || "application/octet-stream",
        });
        setState((prev) => ({
          ...prev,
          uploadId,
          totalChunks,
          chunkStatuses: statuses,
          status: isRunningRef.current ? "running" : "paused",
        }));
      } else {
        setState((prev) => ({
          ...prev,
          status: isRunningRef.current ? "running" : "paused",
        }));
      }

      const pendingIndexes: number[] = [];
      for (let i = 0; i < totalChunks; i += 1) {
        if (statuses[i] !== "success") pendingIndexes.push(i);
      }

      let index = 0;
      let hasFailed = false;
      let uploadError: unknown = null;
      const workers: Promise<void>[] = [];
      for (let w = 0; w < concurrency; w += 1) {
        workers.push(
          (async () => {
            while (index < pendingIndexes.length) {
              const idx = pendingIndexes[index++];
              if (!isRunningRef.current) return;
              const chunk = file.slice(idx * CHUNK_SIZE, (idx + 1) * CHUNK_SIZE);
              const { ok, error } = await uploadSingleChunk(uploadId, idx, chunk);
              if (!ok && isRunningRef.current) {
                hasFailed = true;
                if (uploadError === null) uploadError = error;
              }
            }
          })(),
        );
      }
      await Promise.all(workers);

      if (!isRunningRef.current) {
        return;
      }

      if (hasFailed) {
        throw uploadError ?? new Error("Chunk upload failed");
      }

      const result = await assembleUpload(uploadId);
      setState((prev) => ({
        ...prev,
        status: "completed",
        fileId: result.data.fileId,
        url: result.data.url,
      }));
      localStorage.removeItem(STORAGE_KEY(uploadId));
      isRunningRef.current = false;
    } catch (error) {
      setState((prev) => ({ ...prev, status: "error" }));
      isRunningRef.current = false;
      throw error;
    }
  };

  const start = useCallback(() => {
    return runUpload();
  }, [file, state.uploadId]);

  const pause = useCallback(() => {
    if (state.status !== "running" && !isRunningRef.current) return;
    isRunningRef.current = false;
    abortControllersRef.current.forEach((c) => c.abort());
    abortControllersRef.current = [];
    setState((prev) => ({ ...prev, status: "paused" }));
  }, [state.status]);

  const resume = useCallback(() => {
    return runUpload();
  }, [file, state.uploadId, state.chunkStatuses]);

  const retryChunk = useCallback(
    (index: number) => {
      if (!file || !state.uploadId) return;
      const chunk = file.slice(
        index * CHUNK_SIZE,
        (index + 1) * CHUNK_SIZE,
      );
      uploadSingleChunk(state.uploadId, index, chunk);
    },
    [file, state.uploadId],
  );

  return {
    state,
    start,
    pause,
    resume,
    retryChunk,
    persistedUploads,
    restoreUpload,
  };
};
