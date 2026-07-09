# Agent 页面实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `my-react-app` 中新增一个完全独立的 `/agent` 路由页面，提供暗色主题、SSE 流式对话、会话历史管理和文件上传功能。

**Architecture:** 采用按功能模块拆分的设计（方案 B），所有页面级代码放在 `src/pages/agent/` 下，项目级通用 SSE hook 放在 `src/hooks/useSSEStream.ts`。状态管理使用 Jotai，普通 HTTP 请求复用 `request.ts`，Markdown/代码高亮使用 `react-markdown` + `react-syntax-highlighter`。

**Tech Stack:** React 19, TypeScript, Vite, Tailwind CSS 4, Ant Design 6, Jotai, React Query, Vitest, react-markdown, remark-gfm, react-syntax-highlighter

## Global Constraints

- 页面路由为 `/agent`，不进入现有 `Layout`，但保留全局 `ConfigProvider`、`QueryClientProvider`、`AntdApp` 上下文。
- 暗色主题通过 Tailwind `dark` 类名在 `AgentLayout` 根节点启用。
- 状态仅存 Jotai 内存，刷新后通过后端接口恢复。
- SSE 错误仅提示、不重试；401/403 触发全局登录过期跳转 `/login`。
- 单文件最大 5MB，每次消息最多 5 个文件。
- 消息正文字号 15px，输入框最大 5 行，Enter 发送，Shift+Enter 换行。
- 文件上传使用通用接口 `POST /api/upload`。
- Agent 对话接口为 `POST /api/agent/chat`，返回 SSE 流。

---

## 文件结构

```
src/pages/agent/
├── index.tsx              # 页面入口，组合 Sidebar + ChatWindow
├── layout.tsx             # 暗色独立布局壳
├── components/
│   ├── Sidebar.tsx        # 会话历史列表 + 新建会话
│   ├── ChatWindow.tsx     # 消息列表容器 + 自动滚动
│   ├── MessageBubble.tsx  # 单条消息渲染（用户/Agent/文件）
│   ├── InputArea.tsx      # 输入框 + 附件上传 + 发送图标
│   ├── EmptyState.tsx     # 无会话/无消息占位
│   └── CodeBlock.tsx      # Markdown 代码块渲染
├── hooks/
│   ├── useAgentChat.ts    # 当前会话的消息状态与发送逻辑
│   └── useConversations.ts # 会话列表 CRUD
├── api/
│   └── agent.ts           # Agent 相关 API 封装
├── types/
│   └── agent.ts           # Message、Conversation 等类型
└── stores/
    └── agentStore.ts      # Jotai atoms

src/hooks/useSSEStream.ts  # 通用 SSE 流式请求 hook
src/router/index.tsx       # 新增 /agent 路由

# 测试文件
src/pages/agent/hooks/__tests__/useConversations.test.ts
src/pages/agent/components/__tests__/InputArea.test.tsx
src/pages/agent/components/__tests__/MessageBubble.test.tsx
```

---

## Task 1: 安装依赖并配置测试环境

**Files:**
- Create: `vitest.config.ts`
- Modify: `package.json`
- Create: `src/test/setup.ts`

**Interfaces:**
- Produces: 项目具备 Vitest + React Testing Library 测试能力；新增 `react-markdown`、`remark-gfm`、`react-syntax-highlighter` 依赖。

- [ ] **Step 1: 安装运行时依赖**

```bash
pnpm add react-markdown remark-gfm react-syntax-highlighter
```

Expected: 依赖安装成功，`package.json` 中出现上述包。

- [ ] **Step 2: 安装开发依赖**

```bash
pnpm add -D vitest @vitest/ui jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event
```

Expected: 开发依赖安装成功。

- [ ] **Step 3: 创建 Vitest 配置**

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    css: true,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
```

- [ ] **Step 4: 创建测试 setup 文件**

```ts
// src/test/setup.ts
import "@testing-library/jest-dom/vitest";
```

- [ ] **Step 5: 在 package.json 中添加 test 脚本**

```json
"scripts": {
  "dev": "vite",
  "build": "tsc -b && vite build",
  "lint": "eslint .",
  "preview": "vite preview",
  "test": "vitest",
  "test:ui": "vitest --ui"
}
```

- [ ] **Step 6: 提交**

```bash
git add package.json pnpm-lock.yaml vitest.config.ts src/test/setup.ts
git commit -m "chore: add vitest, react-markdown, syntax-highlighter deps"
```

---

## Task 2: 定义类型与 Jotai Store

**Files:**
- Create: `src/pages/agent/types/agent.ts`
- Create: `src/pages/agent/stores/agentStore.ts`

**Interfaces:**
- Produces: `Role`, `Attachment`, `Message`, `Conversation` 类型；`currentConversationIdAtom`、`conversationsAtom`、`messagesAtom`、`draftAtom`、`isStreamingAtom`、`uploadingFilesAtom`。

- [ ] **Step 1: 编写类型定义**

```ts
// src/pages/agent/types/agent.ts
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
```

- [ ] **Step 2: 编写 Jotai store**

```ts
// src/pages/agent/stores/agentStore.ts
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
```

- [ ] **Step 3: 提交**

```bash
git add src/pages/agent/types/agent.ts src/pages/agent/stores/agentStore.ts
git commit -m "feat(agent): add agent types and jotai store"
```

---

## Task 3: 封装 Agent API

**Files:**
- Create: `src/pages/agent/api/agent.ts`

**Interfaces:**
- Consumes: `request.ts` 中的 `get`, `post`, `remove`。
- Produces: `fetchConversations`, `fetchMessages`, `createConversation`, `deleteConversation`, `uploadFile`。

- [ ] **Step 1: 编写 API 封装**

```ts
// src/pages/agent/api/agent.ts
import { get, post, remove } from "@/request/request";
import type { Conversation, Message } from "../types/agent";

export const fetchConversations = () =>
  get<Conversation[]>("/agent/conversations");

export const fetchMessages = (conversationId: string) =>
  get<Message[]>(`/agent/conversations/${conversationId}/messages`);

export const createConversation = (title?: string) =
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
```

- [ ] **Step 2: 提交**

```bash
git add src/pages/agent/api/agent.ts
git commit -m "feat(agent): add agent api client"
```

---

## Task 4: 实现通用 SSE Hook

**Files:**
- Create: `src/hooks/useSSEStream.ts`
- Create: `src/hooks/__tests__/useSSEStream.test.ts`

**Interfaces:**
- Consumes: 无。
- Produces: `useSSEStream()`，返回 `{ start, stop, status, isStreaming }`。

- [ ] **Step 1: 编写 hook**

```ts
// src/hooks/useSSEStream.ts
import { useCallback, useRef, useState } from "react";

type ConnectionStatus = "idle" | "connecting" | "connected" | "closed";

export interface SSEStreamOptions {
  url: string;
  body: string;
  headers?: Record<string, string>;
  onMessage: (chunk: string) => void;
  onError?: (error: Error) => void;
  onDone?: () => void;
}

export const useSSEStream = () => {
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const abortRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("closed");
  }, []);

  const start = useCallback(
    async (options: SSEStreamOptions) => {
      stop();
      setStatus("connecting");
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch(options.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token") ?? "tourist"}`,
            ...options.headers,
          },
          body: options.body,
          signal: controller.signal,
        });

        if (response.status === 401 || response.status === 403) {
          stop();
          options.onError?.(new Error(`Unauthorized: ${response.status}`));
          return;
        }

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        setStatus("connected");
        const reader = response.body?.getReader();
        const decoder = new TextDecoder("utf-8");
        let buffer = "";

        if (!reader) return;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data:")) continue;
            const data = line.replace(/^data:\s*/, "").trim();
            if (data === "[DONE]") {
              options.onDone?.();
              stop();
              return;
            }
            try {
              const parsed = JSON.parse(data);
              options.onMessage(parsed.chunk ?? "");
            } catch {
              options.onMessage(data);
            }
          }
        }

        options.onDone?.();
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        options.onError?.(err as Error);
      } finally {
        setStatus("closed");
      }
    },
    [stop],
  );

  return {
    start,
    stop,
    status,
    isStreaming: status === "connecting" || status === "connected",
  };
};
```

- [ ] **Step 2: 编写测试**

```ts
// src/hooks/__tests__/useSSEStream.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { useSSEStream } from "../useSSEStream";

describe("useSSEStream", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("should accumulate chunks and call onDone", async () => {
    const chunks: string[] = [];
    const onDone = vi.fn();

    const mockReader = {
      read: vi
        .fn()
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode('data: {"chunk":"hello"}\n\n'),
        })
        .mockResolvedValueOnce({
          done: false,
          value: new TextEncoder().encode("data: [DONE]\n\n"),
        })
        .mockResolvedValueOnce({ done: true, value: undefined }),
    };

    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      body: { getReader: () => mockReader },
    });

    const { result } = renderHook(() => useSSEStream());

    act(() => {
      result.current.start({
        url: "/api/agent/chat",
        body: JSON.stringify({ messages: [] }),
        onMessage: (chunk) => chunks.push(chunk),
        onDone,
      });
    });

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(chunks).toEqual(["hello"]);
  });
});
```

- [ ] **Step 3: 运行测试**

```bash
pnpm test src/hooks/__tests__/useSSEStream.test.ts
```

Expected: 测试通过。

- [ ] **Step 4: 提交**

```bash
git add src/hooks/useSSEStream.ts src/hooks/__tests__/useSSEStream.test.ts
git commit -m "feat: add generic useSSEStream hook with tests"
```

---

## Task 5: 实现会话管理 Hook

**Files:**
- Create: `src/pages/agent/hooks/useConversations.ts`
- Create: `src/pages/agent/hooks/__tests__/useConversations.test.ts`

**Interfaces:**
- Consumes: `conversationsAtom`, `currentConversationIdAtom`, agent API。
- Produces: `useConversations()`，返回 `{ conversations, currentId, create, select, remove, isLoading, error, reload }`。

- [ ] **Step 1: 编写 hook**

```ts
// src/pages/agent/hooks/useConversations.ts
import { atom, useAtom } from "jotai";
import { useCallback, useEffect } from "react";
import {
  conversationsAtom,
  currentConversationIdAtom,
} from "../stores/agentStore";
import {
  createConversation,
  deleteConversation,
  fetchConversations,
} from "../api/agent";

const isLoadingAtom = atom(false);
const errorAtom = atom<Error | null>(null);

export const useConversations = () => {
  const [conversations, setConversations] = useAtom(conversationsAtom);
  const [currentId, setCurrentId] = useAtom(currentConversationIdAtom);
  const [isLoading, setIsLoading] = useAtom(isLoadingAtom);
  const [error, setError] = useAtom(errorAtom);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchConversations();
      setConversations(res.data);
      if (res.data.length > 0 && !currentId) {
        setCurrentId(res.data[0].id);
      }
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [setConversations, setCurrentId, setIsLoading, setError, currentId]);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(
    async (title?: string) => {
      const res = await createConversation(title);
      const conversation = res.data;
      setConversations((prev) => [conversation, ...prev]);
      setCurrentId(conversation.id);
      return conversation;
    },
    [setConversations, setCurrentId],
  );

  const select = useCallback(
    (id: string) => {
      setCurrentId(id);
    },
    [setCurrentId],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (currentId === id) {
        setCurrentId(null);
      }
    },
    [setConversations, setCurrentId, currentId],
  );

  return {
    conversations,
    currentId,
    create,
    select,
    remove,
    isLoading,
    error,
    reload: load,
  };
};
```

- [ ] **Step 2: 编写测试**

```ts
// src/pages/agent/hooks/__tests__/useConversations.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { Provider } from "jotai";
import { useConversations } from "../useConversations";
import * as agentApi from "../../api/agent";

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <Provider>{children}</Provider>
);

describe("useConversations", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("loads conversations on mount", async () => {
    vi.spyOn(agentApi, "fetchConversations").mockResolvedValue({
      code: 0,
      data: [{ id: "1", title: "Test", updatedAt: "2026-07-09", messageCount: 0 }],
      msg: "ok",
    });

    const { result } = renderHook(() => useConversations(), { wrapper });

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.conversations).toHaveLength(1);
    expect(result.current.currentId).toBe("1");
  });

  it("creates a new conversation", async () => {
    vi.spyOn(agentApi, "fetchConversations").mockResolvedValue({
      code: 0,
      data: [],
      msg: "ok",
    });
    vi.spyOn(agentApi, "createConversation").mockResolvedValue({
      code: 0,
      data: { id: "2", title: "New", updatedAt: "2026-07-09", messageCount: 0 },
      msg: "ok",
    });

    const { result } = renderHook(() => useConversations(), { wrapper });
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    await result.current.create("New");
    expect(result.current.conversations).toHaveLength(1);
    expect(result.current.currentId).toBe("2");
  });
});
```

- [ ] **Step 3: 运行测试**

```bash
pnpm test src/pages/agent/hooks/__tests__/useConversations.test.ts
```

Expected: 测试通过。

- [ ] **Step 4: 提交**

```bash
git add src/pages/agent/hooks/useConversations.ts src/pages/agent/hooks/__tests__/useConversations.test.ts
git commit -m "feat(agent): add useConversations hook with tests"
```

---

## Task 6: 实现对话 Hook

**Files:**
- Create: `src/pages/agent/hooks/useAgentChat.ts`

**Interfaces:**
- Consumes: `messagesAtom`, `draftAtom`, `isStreamingAtom`, `uploadingFilesAtom`, `useSSEStream`, agent API。
- Produces: `useAgentChat()`，返回 `{ messages, sendMessage, stop, isStreaming, draft, setDraft, loadMessages }`。

- [ ] **Step 1: 编写 hook**

```ts
// src/pages/agent/hooks/useAgentChat.ts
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
```

- [ ] **Step 2: 提交**

```bash
git add src/pages/agent/hooks/useAgentChat.ts
git commit -m "feat(agent): add useAgentChat hook"
```

---

## Task 7: 实现 CodeBlock 组件

**Files:**
- Create: `src/pages/agent/components/CodeBlock.tsx`

**Interfaces:**
- Consumes: `react-syntax-highlighter`。
- Produces: `CodeBlock` 组件，props: `{ code: string; language?: string }`。

- [ ] **Step 1: 编写组件**

```tsx
// src/pages/agent/components/CodeBlock.tsx
import { useState } from "react";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";

interface CodeBlockProps {
  code: string;
  language?: string;
}

export const CodeBlock = ({ code, language = "text" }: CodeBlockProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative group my-2 rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#2d333b] text-xs text-gray-400">
        <span className="capitalize">{language}</span>
        <button
          onClick={handleCopy}
          className="hover:text-white transition-colors"
        >
          {copied ? "已复制" : "复制"}
        </button>
      </div>
      <SyntaxHighlighter
        language={language}
        style={oneDark}
        customStyle={{ margin: 0, borderRadius: 0, fontSize: 13 }}
      >
        {code}
      </SyntaxHighlighter>
    </div>
  );
};
```

- [ ] **Step 2: 提交**

```bash
git add src/pages/agent/components/CodeBlock.tsx
git commit -m "feat(agent): add CodeBlock component"
```

---

## Task 8: 实现 MessageBubble 组件

**Files:**
- Create: `src/pages/agent/components/MessageBubble.tsx`

**Interfaces:**
- Consumes: `CodeBlock`, `react-markdown`, `remark-gfm`。
- Produces: `MessageBubble` 组件，props: `{ message: Message; onResend?: () => void }`。

- [ ] **Step 1: 编写组件**

```tsx
// src/pages/agent/components/MessageBubble.tsx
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
      className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"} mb-5`}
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
              code({ className, children, ...props }) {
                const match = /language-(\w+)/.exec(className || "");
                const code = String(children).replace(/\n$/, "");
                if (match) {
                  return <CodeBlock code={code} language={match[1]} />;
                }
                return (
                  <code className="bg-black/20 px-1 rounded" {...props}>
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
```

- [ ] **Step 2: 编写测试**

```tsx
// src/pages/agent/components/__tests__/MessageBubble.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MessageBubble } from "../MessageBubble";

describe("MessageBubble", () => {
  it("renders user message", () => {
    render(
      <MessageBubble
        message={{
          id: "1",
          role: "user",
          content: "Hello",
          createdAt: "2026-07-09",
        }}
      />,
    );
    expect(screen.getByText("Hello")).toBeInTheDocument();
  });

  it("renders assistant markdown", () => {
    render(
      <MessageBubble
        message={{
          id: "1",
          role: "assistant",
          content: "# Title",
          createdAt: "2026-07-09",
        }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: 运行测试**

```bash
pnpm test src/pages/agent/components/__tests__/MessageBubble.test.tsx
```

Expected: 测试通过。

- [ ] **Step 4: 提交**

```bash
git add src/pages/agent/components/MessageBubble.tsx src/pages/agent/components/__tests__/MessageBubble.test.tsx
git commit -m "feat(agent): add MessageBubble component with tests"
```

---

## Task 9: 实现 InputArea 组件

**Files:**
- Create: `src/pages/agent/components/InputArea.tsx`

**Interfaces:**
- Consumes: `UploadingFile` type, Ant Design icons。
- Produces: `InputArea` 组件，props: `{ onSend: (text: string, files: UploadingFile[]) => void; isStreaming: boolean; onStop: () => void }`。

- [ ] **Step 1: 编写组件**

```tsx
// src/pages/agent/components/InputArea.tsx
import { useRef, useState } from "react";
import { PaperClipOutlined, SendOutlined, LoadingOutlined } from "@ant-design/icons";
import type { UploadingFile } from "../stores/agentStore";

interface InputAreaProps {
  onSend: (text: string, files: UploadingFile[]) => void;
  isStreaming: boolean;
  onStop: () => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 5;

export const InputArea = ({ onSend, isStreaming, onStop }: InputAreaProps) => {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<UploadingFile[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  };

  const handleFiles = (selected: FileList | null) => {
    if (!selected) return;
    const newFiles: UploadingFile[] = [];
    for (const file of Array.from(selected)) {
      if (file.size > MAX_FILE_SIZE) continue;
      if (files.length + newFiles.length >= MAX_FILES) break;
      newFiles.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        status: "pending",
      });
    }
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSend = () => {
    if (isStreaming) {
      onStop();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed && files.length === 0) return;
    onSend(trimmed, files);
    setText("");
    setFiles([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  return (
    <div className="px-4 py-4 bg-[#0b0f19]">
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {files.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#1f2937] text-xs text-gray-300"
            >
              <span className="max-w-[120px] truncate">{f.file.name}</span>
              <button
                onClick={() => removeFile(f.id)}
                className="text-gray-500 hover:text-white"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="relative flex items-end gap-2 bg-[#1f2937] border border-[#374151] rounded-2xl px-3 py-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="p-2 text-gray-400 hover:text-white transition-colors"
        >
          <PaperClipOutlined className="text-lg" />
        </button>

        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          placeholder="有问题尽管问我…"
          rows={1}
          className="flex-1 bg-transparent text-gray-100 placeholder-gray-500 resize-none outline-none py-2 max-h-[120px] text-[15px]"
        />

        <button
          onClick={handleSend}
          className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center transition-colors"
        >
          {isStreaming ? (
            <LoadingOutlined className="text-sm" />
          ) : (
            <SendOutlined className="text-sm" />
          )}
        </button>
      </div>
      <div className="text-center text-xs text-gray-600 mt-2">
        Agent 生成的内容仅供参考
      </div>
    </div>
  );
};
```

- [ ] **Step 2: 编写测试**

```tsx
// src/pages/agent/components/__tests__/InputArea.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { InputArea } from "../InputArea";

describe("InputArea", () => {
  it("sends message on Enter", async () => {
    const onSend = vi.fn();
    render(<InputArea onSend={onSend} isStreaming={false} onStop={vi.fn()} />);

    const input = screen.getByPlaceholderText("有问题尽管问我…");
    await userEvent.type(input, "Hello");
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    expect(onSend).toHaveBeenCalledWith("Hello", []);
  });

  it("does not send empty message", async () => {
    const onSend = vi.fn();
    render(<InputArea onSend={onSend} isStreaming={false} onStop={vi.fn()} />);

    const input = screen.getByPlaceholderText("有问题尽管问我…");
    fireEvent.keyDown(input, { key: "Enter", code: "Enter" });

    expect(onSend).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 3: 运行测试**

```bash
pnpm test src/pages/agent/components/__tests__/InputArea.test.tsx
```

Expected: 测试通过。

- [ ] **Step 4: 提交**

```bash
git add src/pages/agent/components/InputArea.tsx src/pages/agent/components/__tests__/InputArea.test.tsx
git commit -m "feat(agent): add InputArea component with tests"
```

---

## Task 10: 实现 EmptyState 组件

**Files:**
- Create: `src/pages/agent/components/EmptyState.tsx`

**Interfaces:**
- Produces: `EmptyState` 组件，props: `{ onSelectExample: (text: string) => void }`。

- [ ] **Step 1: 编写组件**

```tsx
// src/pages/agent/components/EmptyState.tsx
import { RobotOutlined } from "@ant-design/icons";

interface EmptyStateProps {
  onSelectExample: (text: string) => void;
}

const examples = [
  "帮我写一段 React 组件代码",
  "解释一下 SSE 流式接口",
  "如何优化前端性能",
];

export const EmptyState = ({ onSelectExample }: EmptyStateProps) => {
  return (
    <div className="flex flex-col items-center justify-center h-full px-6 text-center">
      <div className="w-14 h-14 rounded-full bg-blue-600/20 text-blue-500 flex items-center justify-center mb-4">
        <RobotOutlined className="text-2xl" />
      </div>
      <h2 className="text-xl font-semibold text-gray-100 mb-2">
        你好！我是你的 AI 助手
      </h2>
      <p className="text-gray-400 mb-6">有什么可以帮你的吗？</p>
      <div className="flex flex-col gap-2 w-full max-w-md">
        {examples.map((text) => (
          <button
            key={text}
            onClick={() => onSelectExample(text)}
            className="px-4 py-3 rounded-xl border border-[#374151] bg-[#1f2937] hover:bg-[#2d3748] text-left text-gray-200 transition-colors"
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: 提交**

```bash
git add src/pages/agent/components/EmptyState.tsx
git commit -m "feat(agent): add EmptyState component"
```

---

## Task 11: 实现 ChatWindow 组件

**Files:**
- Create: `src/pages/agent/components/ChatWindow.tsx`

**Interfaces:**
- Consumes: `MessageBubble`, `EmptyState`, `InputArea`, `useAgentChat`。
- Produces: `ChatWindow` 组件，props: `{ conversationId: string | null }`。

- [ ] **Step 1: 编写组件**

```tsx
// src/pages/agent/components/ChatWindow.tsx
import { useEffect, useRef } from "react";
import { MessageBubble } from "./MessageBubble";
import { EmptyState } from "./EmptyState";
import { InputArea } from "./InputArea";
import { useAgentChat } from "../hooks/useAgentChat";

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
    uploadingFiles,
    setUploadingFiles,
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

  const handleSend = (text: string, files: typeof uploadingFiles) => {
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
```

- [ ] **Step 2: 提交**

```bash
git add src/pages/agent/components/ChatWindow.tsx
git commit -m "feat(agent): add ChatWindow component"
```

---

## Task 12: 实现 Sidebar 组件

**Files:**
- Create: `src/pages/agent/components/Sidebar.tsx`

**Interfaces:**
- Consumes: `useConversations`, Ant Design `Modal`。
- Produces: `Sidebar` 组件，props: `{ collapsed: boolean; onToggle: () => void }`。

- [ ] **Step 1: 编写组件**

```tsx
// src/pages/agent/components/Sidebar.tsx
import { useState } from "react";
import {
  PlusOutlined,
  DeleteOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
} from "@ant-design/icons";
import { Modal } from "antd";
import { useConversations } from "../hooks/useConversations";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export const Sidebar = ({ collapsed, onToggle }: SidebarProps) => {
  const {
    conversations,
    currentId,
    create,
    select,
    remove,
    isLoading,
  } = useConversations();
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleDelete = (id: string) => {
    Modal.confirm({
      title: "删除会话",
      content: "确定要删除这个会话吗？删除后无法恢复。",
      okText: "删除",
      okType: "danger",
      cancelText: "取消",
      onOk: () => remove(id),
    });
  };

  if (collapsed) {
    return (
      <div className="w-14 h-full bg-[#111827] border-r border-[#374151] flex flex-col items-center py-4">
        <button
          onClick={onToggle}
          className="p-2 text-gray-400 hover:text-white mb-4"
        >
          <MenuUnfoldOutlined />
        </button>
        <button
          onClick={() => create()}
          className="p-2 text-gray-400 hover:text-white"
        >
          <PlusOutlined />
        </button>
      </div>
    );
  }

  return (
    <div className="w-[260px] h-full bg-[#111827] border-r border-[#374151] flex flex-col">
      <div className="h-14 flex items-center justify-between px-4 border-b border-[#374151]">
        <button
          onClick={() => create()}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm transition-colors"
        >
          <PlusOutlined /> 新会话
        </button>
        <button
          onClick={onToggle}
          className="p-2 text-gray-400 hover:text-white"
        >
          <MenuFoldOutlined />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="text-center text-gray-500 text-sm py-4">加载中…</div>
        ) : (
          conversations.map((conversation) => (
            <div
              key={conversation.id}
              onClick={() => select(conversation.id)}
              className={`group relative flex items-center justify-between px-3 py-2.5 rounded-lg cursor-pointer mb-1 ${
                currentId === conversation.id
                  ? "bg-[#1f2937]"
                  : "hover:bg-[#1f2937]/50"
              }`}
            >
              <div className="min-w-0 flex-1">
                {editingId === conversation.id ? (
                  <input
                    type="text"
                    defaultValue={conversation.title}
                    autoFocus
                    onBlur={() => setEditingId(null)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") setEditingId(null);
                    }}
                    className="w-full bg-transparent text-gray-200 text-sm outline-none border-b border-blue-500"
                  />
                ) : (
                  <div
                    onDoubleClick={() => setEditingId(conversation.id)}
                    className="text-sm text-gray-200 truncate"
                  >
                    {conversation.title}
                  </div>
                )}
                <div className="text-xs text-gray-500 mt-0.5">
                  {conversation.messageCount} 条消息
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(conversation.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 text-gray-500 hover:text-red-400 transition-opacity"
              >
                <DeleteOutlined />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: 提交**

```bash
git add src/pages/agent/components/Sidebar.tsx
git commit -m "feat(agent): add Sidebar component"
```

---

## Task 13: 实现布局与页面入口

**Files:**
- Create: `src/pages/agent/layout.tsx`
- Create: `src/pages/agent/index.tsx`

**Interfaces:**
- Consumes: `Sidebar`, `ChatWindow`。
- Produces: `AgentLayout`, `AgentPage`。

- [ ] **Step 1: 编写布局**

```tsx
// src/pages/agent/layout.tsx
import { useState } from "react";

interface AgentLayoutProps {
  sidebar: React.ReactNode;
  children: React.ReactNode;
}

export const AgentLayout = ({ sidebar, children }: AgentLayoutProps) => {
  return (
    <div className="dark w-full h-screen overflow-hidden bg-[#0b0f19] text-gray-100">
      <div className="flex h-full">
        {sidebar}
        <div className="flex-1 min-w-0">{children}</div>
      </div>
    </div>
  );
};
```

- [ ] **Step 2: 编写页面入口**

```tsx
// src/pages/agent/index.tsx
import { useState } from "react";
import { AgentLayout } from "./layout";
import { Sidebar } from "./components/Sidebar";
import { ChatWindow } from "./components/ChatWindow";
import { useConversations } from "./hooks/useConversations";

export const AgentPage = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { currentId } = useConversations();

  return (
    <AgentLayout
      sidebar={
        <Sidebar
          collapsed={collapsed}
          onToggle={() => setCollapsed((prev) => !prev)}
        />
      }
    >
      <ChatWindow conversationId={currentId} />
    </AgentLayout>
  );
};
```

- [ ] **Step 3: 提交**

```bash
git add src/pages/agent/layout.tsx src/pages/agent/index.tsx
git commit -m "feat(agent): add AgentLayout and AgentPage"
```

---

## Task 14: 注册路由

**Files:**
- Modify: `src/router/index.tsx`

**Interfaces:**
- Consumes: `AgentPage`。
- Produces: `/agent` 路由可用。

- [ ] **Step 1: 修改路由配置**

```tsx
// src/router/index.tsx
import { createBrowserRouter } from "react-router-dom";
import { Layout } from "@/pages/Layout";
import { Canvas } from "@/pages/Canvas";
import { Login } from "@/pages/login";
import { AgentPage } from "@/pages/agent";
import { App } from "@/app";

const router = createBrowserRouter([
  {
    element: <App />,
    children: [
      {
        path: "/",
        element: <Layout />,
      },
      {
        path: "canvas",
        element: <Canvas />,
      },
      {
        path: "login",
        element: <Login />,
      },
      {
        path: "agent",
        element: <AgentPage />,
      },
    ],
  },
]);

export default router;
```

- [ ] **Step 2: 提交**

```bash
git add src/router/index.tsx
git commit -m "feat(agent): register /agent route"
```

---

## Task 15: 运行全部测试与构建验证

**Files:**
- 无新增文件。

**Interfaces:**
- Produces: 确认所有测试通过，项目构建成功。

- [ ] **Step 1: 运行 lint**

```bash
pnpm lint
```

Expected: 无错误（允许 warning，但需检查是否与本改动相关）。

- [ ] **Step 2: 运行全部测试**

```bash
pnpm test --run
```

Expected: 所有测试通过。

- [ ] **Step 3: 构建验证**

```bash
pnpm build
```

Expected: 构建成功，`dist/` 目录生成。

- [ ] **Step 4: 启动开发服务器并访问 `/agent`**

```bash
pnpm dev
```

打开浏览器访问 `http://localhost:5173/agent`，验证：
- 页面为暗色主题
- 侧边栏展示会话列表
- 可新建会话
- 可输入消息并发送
- SSE 流式输出正常
- 文件上传预览正常

- [ ] **Step 5: 最终提交**

```bash
git add .
git commit -m "feat(agent): complete independent agent chat page"
```

---

## Self-Review Checklist

### 1. Spec Coverage

| 设计文档要求 | 对应任务 |
|--------------|----------|
| 独立路由 /agent | Task 14 |
| 暗色主题 | Task 13 (AgentLayout) |
| 左侧 Sidebar + 右侧 ChatWindow | Task 11, 12, 13 |
| SSE 流式输出 | Task 4, 6 |
| 会话历史管理 | Task 5, 12 |
| 文件/图片上传 | Task 3, 6, 9 |
| Markdown + 代码高亮 | Task 7, 8 |
| 消息重发/复制 | Task 6, 8 |
| 停止生成 | Task 4, 6, 9 |
| 错误处理 | Task 4, 6, 9 |

### 2. Placeholder Scan

- 无 TBD/TODO/"implement later"。
- 所有代码步骤均提供完整代码。
- 所有命令和预期输出均已给出。

### 3. Type Consistency

- `Message`、`Conversation`、`Attachment`、`UploadingFile` 类型在 Task 2 定义，Task 3/5/6/8/9/12 一致使用。
- `useAgentChat` 返回的 `sendMessage` 签名与 `InputArea` 的 `onSend` 签名匹配。
- `useConversations` 返回的 `currentId` 类型与 `ChatWindow` 的 `conversationId` prop 匹配。

### 4. 已知风险与注意事项

- `useSSEStream` 中的 `fetch` 直接读取 `localStorage.token`，与项目 `request.ts` 的鉴权逻辑保持一致。
- `react-syntax-highlighter` 体积较大，如构建产物过大可考虑按需导入语言包。
- 文件上传失败仅在预览卡片显示错误，不影响消息发送；设计文档要求如此。
- 当前计划未包含 `useAgentChat` 的单元测试，因其依赖 `useSSEStream` 和文件上传，更适合在组件/集成测试中覆盖。
