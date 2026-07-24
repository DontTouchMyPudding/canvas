import { post } from "@/request/request";
import type {
  AssembleResponse,
  UploadChunkResponse,
  UploadSessionRequest,
  UploadSessionResponse,
} from "../types/upload";

export const createSession = (body: UploadSessionRequest) =>
  post<UploadSessionResponse, UploadSessionRequest>("/upload/sessions", body);

export const uploadChunk = (
  uploadId: string,
  chunkIndex: number,
  chunk: Blob,
  hash: string,
  signal?: AbortSignal,
) =>
  post<UploadChunkResponse, Blob>(
    `/upload/chunks/${uploadId}/${chunkIndex}`,
    chunk,
    {
      headers: {
        "Content-Type": "application/octet-stream",
        "X-Chunk-Hash": `sha256=${hash}`,
      },
      timeout: 120000,
      signal,
    },
  );

export const assembleUpload = (uploadId: string) =>
  post<AssembleResponse, void>(
    `/upload/assemble/${uploadId}`,
    undefined,
    { timeout: 600_000 },
  );
