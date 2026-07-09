import { atom } from "jotai";
import type { Conversation, Message } from "../types/agent";

export const currentConversationIdAtom = atom<string | null>(null);

export const conversationsAtom = atom<Conversation[]>([]);

export const messagesAtom = atom<Message[]>([]);

export const draftAtom = atom("");

export const isStreamingAtom = atom(false);

export interface UploadingFile {
  id: string;
  file: File;
  url?: string;
  status: "pending" | "uploading" | "done" | "error";
  error?: string;
}

export const uploadingFilesAtom = atom<UploadingFile[]>([]);
