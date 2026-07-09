import { get, post, remove } from "@/request/request";
import type { Conversation, Message } from "../types/agent";

export const fetchConversations = () =>
  get<Conversation[]>("/agent/conversations");

export const fetchMessages = (conversationId: string) =>
  get<Message[]>(`/agent/conversations/${conversationId}/messages`);

export const createConversation = (title?: string) =>
  post<Conversation, { title?: string }>("/agent/conversations", { title });

export const deleteConversation = (conversationId: string) =>
  remove<null>(`/agent/conversations/${conversationId}`);

export const uploadFile = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  return post<{ url: string; name: string }, FormData>("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
};
