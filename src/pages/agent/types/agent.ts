export type Role = "user" | "assistant";

export interface Attachment {
  url: string;
  name: string;
  type: string;
  size?: number;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  reasoning?: string;
  attachments?: Attachment[];
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
}

export interface ChatPayload {
  conversationId: string;
  messages: Message[];
}
