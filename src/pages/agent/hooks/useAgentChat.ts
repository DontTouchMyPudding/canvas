import { useAtom } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSSEStream } from "@/hooks/useSSEStream";
import {
  draftAtom,
  isStreamingAtom,
  messagesAtom,
  uploadingFilesAtom,
  type UploadingFile,
} from "../stores/agentStore";
import { createConversation, fetchMessages, uploadFile } from "../api/agent";
import { CONVERSATIONS_QUERY_KEY } from "../hooks/useConversations";
import type { Attachment, Conversation, Message } from "../types/agent";

const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const messagesQueryKey = (conversationId: string | null) =>
  ["agent", "messages", conversationId];

interface ApiResponse<T> {
  code: number;
  data: T;
  msg: string;
}

interface UseAgentChatOptions {
  /** 流式回答结束后，通知外层可以导航到对应会话路由 */
  onConversationReady?: (id: string) => void;
}

export const useAgentChat = (
  conversationId: string | null,
  options: UseAgentChatOptions = {},
) => {
  const { onConversationReady } = options;
  const queryClient = useQueryClient();
  const [messages, setMessages] = useAtom(messagesAtom);
  const [draft, setDraft] = useAtom(draftAtom);
  const [isStreaming, setIsStreaming] = useAtom(isStreamingAtom);
  const [uploadingFiles, setUploadingFiles] = useAtom(uploadingFilesAtom);
  const { start: startStream, stop: stopStream, isStreaming: streamActive } =
    useSSEStream();

  // 用于在欢迎页发送多条消息时复用首次创建的会话 ID
  const createdIdRef = useRef<string | null>(conversationId);
  useEffect(() => {
    createdIdRef.current = conversationId;
  }, [conversationId]);

  const {
    data: messagesData,
    isLoading: isLoadingMessages,
    error: messagesError,
    refetch: refetchMessages,
  } = useQuery({
    queryKey: messagesQueryKey(conversationId),
    queryFn: () => fetchMessages(conversationId!),
    enabled: !!conversationId,
    select: (res) => res.data,
  });

  useEffect(() => {
    setMessages(conversationId ? (messagesData ?? []) : []);
  }, [conversationId, messagesData, setMessages]);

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
            prev.map((f) =>
              f.id === item.id ? { ...f, status: "done", url: res.data.url } : f,
            ),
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
      if (!text.trim() && files.length === 0) return;

      let activeConversationId = conversationId ?? createdIdRef.current;

      // 没有会话时先创建，并立即更新侧边栏缓存
      if (!activeConversationId) {
        const title = text.trim().slice(0, 50);
        const res = await createConversation(title);
        activeConversationId = res.data.id;
        createdIdRef.current = activeConversationId;

        queryClient.setQueryData(
          CONVERSATIONS_QUERY_KEY,
          (old: ApiResponse<Conversation[]> | undefined) => {
            if (!old) return { code: 0, data: [res.data], msg: "ok" };
            return { ...old, data: [res.data, ...old.data] };
          },
        );
      }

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
        reasoning: "",
        createdAt: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);

      const finish = () => {
        setIsStreaming(false);
        if (activeConversationId) {
          onConversationReady?.(activeConversationId);
        }
      };

      await startStream({
        url: `${location.origin}/api/agent/chat`,
        body: JSON.stringify({
          conversationId: activeConversationId,
          messages: [...messages, userMessage],
        }),
        onMessage: (chunk, type) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessage.id
                ? {
                    ...msg,
                    [type === "reasoning" ? "reasoning" : "content"]:
                      (msg[type === "reasoning" ? "reasoning" : "content"] || "") + chunk,
                  }
                : msg,
            ),
          );
        },
        onError: finish,
        onDone: finish,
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
      onConversationReady,
      queryClient,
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
    isLoadingMessages,
    messagesError: messagesError as Error | null,
    refetchMessages,
    uploadingFiles,
    setUploadingFiles,
  };
};
