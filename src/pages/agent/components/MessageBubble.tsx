import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Message } from "../types/agent";
import { CodeBlock } from "./CodeBlock";
import { UserOutlined, RobotOutlined, ReloadOutlined, CopyOutlined } from "@ant-design/icons";

interface MessageBubbleProps {
  message: Message;
  onResend?: () => void;
}

export const MessageBubble = ({ message, onResend }: MessageBubbleProps) => {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"} mb-5 group`}
    >
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
          isUser ? "bg-blue-600" : "bg-gray-600"
        } text-white`}
      >
        {isUser ? <UserOutlined /> : <RobotOutlined />}
      </div>

      <div className={`max-w-[75%] ${isUser ? "items-end" : "items-start"} flex flex-col`}>
        <div
          className={`relative px-4 py-3 rounded-2xl text-[15px] leading-relaxed ${
            isUser
              ? "bg-blue-600 text-white rounded-br-sm"
              : "bg-[#1f2937] text-gray-100 rounded-bl-sm"
          }`}
        >
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-2">
              {message.attachments.map((att) => (
                <div key={att.url} className="text-xs bg-black/20 rounded px-2 py-1">
                  {att.name}
                </div>
              ))}
            </div>
          )}

          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              code(props) {
                const { className, children } = props;
                const match = /language-(\w+)/.exec(className || "");
                const code = String(children).replace(/\n$/, "");
                if (match) {
                  return <CodeBlock code={code} language={match[1]} />;
                }
                return (
                  <code className="bg-black/20 px-1 rounded">
                    {children}
                  </code>
                );
              },
            }}
          >
            {message.content || " "}
          </ReactMarkdown>
        </div>

        <div className="flex gap-2 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
          {!isUser && (
            <button
              onClick={handleCopy}
              className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1"
            >
              <CopyOutlined /> {copied ? "已复制" : "复制"}
            </button>
          )}
          {isUser && onResend && (
            <button
              onClick={onResend}
              className="text-xs text-gray-500 hover:text-gray-300 flex items-center gap-1"
            >
              <ReloadOutlined /> 重发
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
