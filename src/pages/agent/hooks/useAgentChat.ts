import { useAtom } from "jotai";
import { useCallback } from "react";
import { useSSEStream } from "@/hooks/useSSEStream";
import {
  draftAtom,
  isStreamingAtom,
  messagesAtom,
  uploadingFilesAtom,
  type UploadingFile,
} from "../stores/agentStore";
import { fetchMessages, uploadFile } from "../api/agent";
import type { Attachment, Message } from "../types/agent";

const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const useAgentChat = (conversationId: string | null) => {
  const [messages, setMessages] = useAtom(messagesAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  const [isStreaming, setIsStreaming] = useAtom(isStreamingAtom);
  const [uploadingFiles, setUploadingFiles] = useAtom(uploadingFilesAtom);
  const { start: startStream, stop: stopStream, isStreaming: streamActive } =
    useSSEStream();

  const loadMessages = useCallback(async () => {
    if (!conversationId) {
      setMessages([]);
      return;
    }
    const res = await fetchMessages(conversationId);
    setMessages(res.data);
  }, [conversationId, setMessages]);

  const uploadAttachments = useCallback(
    async (files: UploadingFile[]) => {
      const attachments: Attachment[] = [];
      for (const item of files) {
        try {
          setUploadingFiles((prev) =>
            prev.map((f) =>
              f.id === item.id ? { ...f, status: "uploading" } : f,
            ),
          );
          const res = await uploadFile(item.file);
          attachments.push({
            url: res.data.url,
            name: res.data.name,
            type: item.file.type,
            size: item.file.size,
          });
          setUploadingFiles((prev) =>
            prev.map((f) => (f.id === item.id ? { ...f, status: "done", url: res.data.url } : f)),
          );
        } catch (err) {
          setUploadingFiles((prev) =>
            prev.map((f) =>
              f.id === item.id
                ? { ...f, status: "error", error: (err as Error).message }
                : f,
            ),
          );
        }
      }
      return attachments;
    },
    [setUploadingFiles],
  );

  const sendMessage = useCallback(
    async (text: string, files: UploadingFile[] = []) => {
      if (!conversationId || (!text.trim() && files.length === 0)) return;

      const attachments = files.length > 0 ? await uploadAttachments(files) : [];

      const userMessage: Message = {
        id: generateId(),
        role: "user",
        content: text,
        attachments,
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setDraft("");
      setUploadingFiles([]);
      setIsStreaming(true);

      const assistantMessage: Message = {
        id: generateId(),
        role: "assistant",
        content: "",
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);

      await startStream({
        url: `${location.origin}/api/agent/chat`,
        body: JSON.stringify({
          conversationId,
          messages: [...messages, userMessage],
        }),
        onMessage: (chunk) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessage.id
                ? { ...msg, content: msg.content + chunk }
                : msg,
            ),
          );
        },
        onError: () => {
          setIsStreaming(false);
        },
        onDone: () => {
          setIsStreaming(false);
        },
      });
    },
    [
      conversationId,
      messages,
      setMessages,
      setDraft,
      setUploadingFiles,
      setIsStreaming,
      startStream,
      uploadAttachments,
    ],
  );

  const stop = useCallback(() => {
    stopStream();
    setIsStreaming(false);
  }, [stopStream, setIsStreaming]);

  return {
    messages,
    draft,
    setDraft,
    isStreaming: isStreaming || streamActive,
    sendMessage,
    stop,
    loadMessages,
    uploadingFiles,
    setUploadingFiles,
  };
};
