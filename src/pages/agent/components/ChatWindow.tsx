import { useEffect, useRef } from "react";
import { MessageBubble } from "./MessageBubble";
import { EmptyState } from "./EmptyState";
import { InputArea } from "./InputArea";
import { useAgentChat } from "../hooks/useAgentChat";
import type { UploadingFile } from "../stores/agentStore";

interface ChatWindowProps {
  conversationId: string | null;
}

export const ChatWindow = ({ conversationId }: ChatWindowProps) => {
  const {
    messages,
    sendMessage,
    stop,
    isStreaming,
    loadMessages,
  } = useAgentChat(conversationId);
  const bottomRef = useRef<HTMLDivElement>(null);
  const shouldScrollRef = useRef(true);

  useEffect(() => {
    loadMessages();
  }, [conversationId, loadMessages]);

  useEffect(() => {
    if (shouldScrollRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const isNearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 50;
    shouldScrollRef.current = isNearBottom;
  };

  const handleSend = (text: string, files: UploadingFile[]) => {
    shouldScrollRef.current = true;
    sendMessage(text, files);
  };

  return (
    <div className="flex flex-col h-full bg-[#0b0f19]">
      <div className="h-14 flex items-center px-4 border-b border-[#374151]">
        <h1 className="text-lg font-medium text-gray-100">AI 助手</h1>
      </div>

      <div
        className="flex-1 overflow-y-auto px-4 py-6"
        onScroll={handleScroll}
      >
        {messages.length === 0 ? (
          <EmptyState onSelectExample={(text) => handleSend(text, [])} />
        ) : (
          messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              onResend={
                message.role === "user"
                  ? () => sendMessage(message.content, [])
                  : undefined
              }
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <InputArea
        onSend={handleSend}
        isStreaming={isStreaming}
        onStop={stop}
      />
    </div>
  );
};
