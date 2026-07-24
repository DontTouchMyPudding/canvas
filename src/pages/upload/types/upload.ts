export interface UploadSessionRequest {
  uploadId: string;
  fileName: string;
  totalSize: number;
  totalChunks: number;
  contentType: string;
}

export interface UploadSessionResponse {
  uploadId: string;
}

export interface UploadChunkResponse {
  chunkIndex: number;
}

export interface AssembleResponse {
  url: string;
  name: string;
  fileId: string;
  size: number;
}

export type ChunkStatus = "pending" | "uploading" | "success" | "failed";

export interface UploadState {
  uploadId: string;
  totalChunks: number;
  chunkStatuses: ChunkStatus[];
  progress: number;
  status: "idle" | "running" | "paused" | "completed" | "error";
  fileId?: string;
  url?: string;
}

export interface PersistedUploadState {
  uploadId: string;
  fileName: string;
  contentType: string;
  totalSize: number;
  lastModified: number;
  totalChunks: number;
  chunkStatuses: ChunkStatus[];
  chunkHashes: string[];
}
