import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Message } from "../types/agent";
import { CodeBlock } from "./CodeBlock";
import {
  UserOutlined,
  RobotOutlined,
  ReloadOutlined,
  CopyOutlined,
  DownOutlined,
  RightOutlined,
} from "@ant-design/icons";

interface MessageBubbleProps {
  message: Message;
  onResend?: () => void;
}

export const MessageBubble = ({ message, onResend }: MessageBubbleProps) => {
  const isUser = message.role === "user";
  const [copied, setCopied] = useState(false);
  const [reasoningExpanded, setReasoningExpanded] = useState(true);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const hasReasoning = !isUser && !!message.reasoning?.trim();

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

      <div
        className={`max-w-[75%] ${isUser ? "items-end" : "items-start"} flex flex-col`}
      >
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
                <div
                  key={att.url}
                  className="text-xs bg-black/20 rounded px-2 py-1"
                >
                  {att.name}
                </div>
              ))}
            </div>
          )}

          {hasReasoning && (
            <div className="mb-3">
              <button
                onClick={() => setReasoningExpanded((v) => !v)}
                className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-300 mb-2"
              >
                {reasoningExpanded ? <DownOutlined /> : <RightOutlined />}
                思考过程
              </button>
              {reasoningExpanded && (
                <div className="text-sm text-gray-400 bg-gray-800/60 rounded-lg p-3 whitespace-pre-wrap">
                  {message.reasoning}
                </div>
              )}
            </div>
          )}

          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              h1: ({ children }) => <h1 className="text-xl font-bold mt-4 mb-2">{children}</h1>,
              h2: ({ children }) => <h2 className="text-lg font-bold mt-4 mb-2">{children}</h2>,
              h3: ({ children }) => <h3 className="text-base font-bold mt-3 mb-1">{children}</h3>,
              h4: ({ children }) => <h4 className="text-sm font-bold mt-3 mb-1">{children}</h4>,
              h5: ({ children }) => <h5 className="text-sm font-semibold mt-2 mb-1">{children}</h5>,
              h6: ({ children }) => <h6 className="text-xs font-semibold mt-2 mb-1">{children}</h6>,
              p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
              ul: ({ children }) => <ul className="list-disc pl-5 mb-3">{children}</ul>,
              ol: ({ children }) => <ol className="list-decimal pl-5 mb-3">{children}</ol>,
              li: ({ children }) => <li className="mb-1">{children}</li>,
              a: ({ href, children }) => (
                <a href={href} className="text-blue-400 hover:underline" target="_blank" rel="noopener noreferrer">
                  {children}
                </a>
              ),
              blockquote: ({ children }) => (
                <blockquote className="border-l-4 border-gray-500 pl-3 italic my-3">{children}</blockquote>
              ),
              hr: () => <hr className="border-gray-600 my-4" />,
              code(props) {
                const { className, children } = props;
                const match = /language-(\w+)/.exec(className || "");
                const code = String(children).replace(/\n$/, "");
                if (match) {
                  return <CodeBlock code={code} language={match[1]} />;
                }
                return (
                  <code className="bg-black/20 px-1 rounded">{children}</code>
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
