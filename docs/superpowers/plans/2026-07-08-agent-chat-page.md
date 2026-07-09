# Agent 对话页面实现计划

> **For agentic workers:** REQUIRED: Use `superpowers:subagent-driven-development` (if subagents available) or `superpowers:executing-plans` to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 `my-react-app` 中新增 `/chat` 路由，实现一个支持会话列表、流式回复、Markdown 渲染、图片上传（最多 5 张）的通用 AI 聊天页面。

**Architecture:** 组件化架构，页面级组合 `ChatSidebar` + `MessageList` + `ChatInput`；状态分层：Jotai 管理客户端临时状态（当前会话、输入内容、流式消息），React Query 管理服务端状态（会话列表、历史消息）；流式响应复用现有 `RobustSSEClient`。

**Tech Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Ant Design 6 + Jotai + TanStack Query + `react-markdown` + `react-syntax-highlighter` + Vitest（工具函数测试）

---

## 文件结构

```
src/
├── api/
│   └── chat.ts                 # 聊天相关 REST + SSE API
├── types/
│   └── chat.ts                 # Session / Message / Attachment 类型
├── router/
│   └── index.tsx               # 新增 /chat 路由（修改）
└── pages/
    └── Chat/
        ├── index.tsx           # 页面容器
        ├── components/
        │   ├── ChatSidebar.tsx
        │   ├── ChatHeader.tsx
        │   ├── MessageList.tsx
        │   ├── MessageItem.tsx
        │   ├── ChatInput.tsx
        │   └── ImageUploader.tsx
        ├── atoms/
        │   └── chatAtoms.ts
        ├── hooks/
        │   ├── useSessions.ts
        │   ├── useMessages.ts
        │   └── useChat.ts
        ├── utils/
        │   ├── message.ts
        │   └── message.test.ts
        └── index.module.scss   # 页面级 SCSS（可选）
```

---

## Chunk 1: 依赖与测试基建

### Task 1: 安装运行时依赖

**Files:**
- Modify: `package.json`

**步骤：**

- [ ] **Step 1: 安装依赖包**

```bash
cd /d/code/mycode/my-react-app
pnpm add react-markdown react-syntax-highlighter
pnpm add -D @types/react-syntax-highlighter
```

- [ ] **Step 2: 验证安装**

```bash
pnpm list react-markdown react-syntax-highlighter
```

Expected: 两个包版本号正常显示，无报错。

- [ ] **Step 3: Commit**

```bash
cd /d/code/mycode/my-react-app
git add package.json pnpm-lock.yaml
git commit -m "deps: add react-markdown and react-syntax-highlighter

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 2: 添加 Vitest 测试框架

**Files:**
- Modify: `package.json`
- Modify: `vite.config.ts`
- Create: `src/test/setup.ts`

**步骤：**

- [ ] **Step 1: 安装 Vitest 及测试库**

```bash
cd /d/code/mycode/my-react-app
pnpm add -D vitest @testing-library/react @testing-library/jest-dom jsdom
```

- [ ] **Step 2: 修改 package.json 添加 test 脚本**

```json
"scripts": {
  "dev": "vite",
  "build": "tsc -b && vite build",
  "lint": "eslint .",
  "preview": "vite preview",
  "test": "vitest"
}
```

- [ ] **Step 3: 修改 vite.config.ts**

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// 注意：保留现有的 server.proxy 配置（/api 和 /deep-seek）
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "https://localhost:8888",
        changeOrigin: true,
      },
      "/deep-seek": {
        target: "https://api.deepseek.com",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/deep-seek/, ""),
      },
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
  },
});
```

- [ ] **Step 4: 创建 src/test/setup.ts**

```ts
import "@testing-library/jest-dom";
```

- [ ] **Step 5: 创建占位测试验证配置**

Create: `src/test/smoke.test.ts`

```ts
import { describe, it, expect } from "vitest";

describe("vitest smoke", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});
```

Run:

```bash
pnpm test --run
```

Expected: 1 passed.

- [ ] **Step 6: Commit**

```bash
git add package.json pnpm-lock.yaml vite.config.ts src/test/
git commit -m "chore: setup vitest for unit tests

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Chunk 2: 类型定义与 API 层

### Task 3: 创建聊天类型定义

**Files:**
- Create: `src/types/chat.ts`

- [ ] **Step 1: 创建类型文件**

```ts
export type Role = "user" | "assistant" | "system";

export interface Session {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface Attachment {
  id: string;
  type: "image";
  url: string;
  name?: string;
}

export interface Message {
  id: string;
  sessionId: string;
  role: Role;
  content: string;
  attachments?: Attachment[];
  createdAt: string;
}

export interface SendMessageBody {
  role: "user";
  content: string;
  attachments?: Attachment[];
}

export interface UploadResponse {
  id: string;
  url: string;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/types/chat.ts
git commit -m "types: add chat domain types

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4: 创建聊天 API 层

**Files:**
- Create: `src/api/chat.ts`
- Modify: `src/request/RobustSSEClient.ts`（可选，无需改动，复用即可）

- [ ] **Step 1: 创建 API 文件**

```ts
import { get, post, put, remove } from "@/request/request";
import type {
  Attachment,
  Message,
  SendMessageBody,
  Session,
  UploadResponse,
} from "@/types/chat";
import RobustSSEClient from "@/request/RobustSSEClient";

export const getSessions = () =>
  get<Session[]>("/chat/sessions").then((res) => res.data);

export const createSession = () =>
  post<Session, unknown>("/chat/sessions", {}).then((res) => res.data);

export const updateSessionTitle = (sessionId: string, title: string) =>
  put<Session, { title: string }>(`/chat/sessions/${sessionId}`, { title }).then(
    (res) => res.data,
  );

export const deleteSession = (sessionId: string) =>
  remove(`/chat/sessions/${sessionId}`).then((res) => res.data);

export const getMessages = (sessionId: string) =>
  get<Message[]>(`/chat/sessions/${sessionId}/messages`).then((res) => res.data);

export const sendUserMessage = (sessionId: string, body: SendMessageBody) =>
  post<Message, SendMessageBody>(
    `/chat/sessions/${sessionId}/messages`,
    body,
  ).then((res) => res.data);

export const uploadImage = (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  return post<UploadResponse, FormData>("/upload", formData).then(
    (res) => res.data,
  );
};

interface SSEMessagePart {
  type: "text" | "image_url";
  text?: string;
  image_url?: { url: string };
}

export interface ChatCompletionMessage {
  role: "user" | "assistant" | "system";
  content: string | SSEMessagePart[];
}

export const fetchChatBySSE = (
  sessionId: string,
  messages: ChatCompletionMessage[],
  onMessage: (chunk: string) => void,
  onDone?: () => void,
  onError?: (err: unknown) => void,
) => {
  const token = localStorage.getItem("token") ?? "tourist";
  return new RobustSSEClient({
    url: "/deep-seek/chat/completions",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      model: "deepseek-v4-pro",
      sessionId,
      messages,
      think: { type: "enabled" },
      reasoning_effort: "high",
      stream: true,
    }),
    onMessage: (line: Record<string, unknown>) => {
      const choices = line.choices as Array<{
        delta?: { content?: string };
      }> | undefined;
      const text = choices?.[0]?.delta?.content ?? "";
      if (text) onMessage(text);
    },
    onError: (err) => {
      console.error("SSE error", err);
      onError?.(err);
    },
    onStatusChange: (status) => {
      if (status === "closed") {
        onDone?.();
      }
    },
  });
};
```

- [ ] **Step 2: Commit**

```bash
git add src/api/chat.ts
git commit -m "api: add chat REST and SSE wrappers

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 4.5: 更新 RobustSSEClient 的 onMessage 类型和鉴权事件

**Files:**
- Modify: `src/request/RobustSSEClient.ts`
- Modify: `src/api/fetchModel.ts:25`

- [ ] **Step 1: 将 `RobustSSEClient` 的 `onMessage` 类型从 `Record<string, string>` 改为 `Record<string, unknown>`，并导入事件总线**

```ts
import { bus } from "@/shared/eventsBus";

interface SSEOptions {
  url: string;
  method?: string;
  body?: string;
  maxRetry?: number;
  retryDelay?: number;
  headers?: Record<string, string>;
  onMessage?: (data: Record<string, unknown>) => void;
  onError?: (err: unknown) => void;
  onStatusChange?: (status: ConnectionStatus) => void;
}
```

- [ ] **Step 2: 在 401/403 时触发全局未授权事件**

在 `connect()` 方法中：

```ts
if (response.status === 403 || response.status === 401) {
  bus.emit("http:unauthorized", {});
  this.close();
  return;
}
```

- [ ] **Step 3: 同步更新 `fetchModel.ts` 中的回调签名**

```ts
onMessage: (line: Record<string, unknown>) => {
  onMessage?.(line);
},
```

- [ ] **Step 4: Commit**

```bash
git add src/request/RobustSSEClient.ts src/api/fetchModel.ts
git commit -m "fix(sse): widen onMessage payload type and emit auth event

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Chunk 3: 工具函数与状态管理

### Task 5: 实现消息工具函数（TDD）

**Files:**
- Create: `src/pages/Chat/utils/message.ts`
- Create: `src/pages/Chat/utils/message.test.ts`

- [ ] **Step 1: 写失败测试**

Create: `src/pages/Chat/utils/message.test.ts`

```ts
import { describe, it, expect } from "vitest";
import {
  buildUserContent,
  buildCompletionMessages,
  truncateTitle,
} from "./message";
import type { Attachment, Message } from "@/types/chat";

describe("buildUserContent", () => {
  it("returns text for plain text message", () => {
    expect(buildUserContent("hello", [])).toBe("hello");
  });

  it("returns array with text and image parts", () => {
    const attachments: Attachment[] = [
      { id: "1", type: "image", url: "http://a.jpg" },
    ];
    const result = buildUserContent("look", attachments);
    expect(Array.isArray(result)).toBe(true);
    expect(result).toEqual([
      { type: "text", text: "look" },
      { type: "image_url", image_url: { url: "http://a.jpg" } },
    ]);
  });
});

describe("buildCompletionMessages", () => {
  it("prepends system message and maps user message", () => {
    const messages: Message[] = [
      {
        id: "1",
        sessionId: "s1",
        role: "user",
        content: "hi",
        createdAt: "2026-01-01",
      },
    ];
    const result = buildCompletionMessages(messages);
    expect(result[0]).toEqual({ role: "system", content: "You are a helpful assistant." });
    expect(result[1]).toEqual({ role: "user", content: "hi" });
  });
});

describe("truncateTitle", () => {
  it("truncates long text to 20 chars", () => {
    expect(truncateTitle("这是一个非常长的标题用于测试截断逻辑", 20)).toBe(
      "这是一个非常长的标题用于",
    );
  });

  it("returns original text if short", () => {
    expect(truncateTitle("短标题", 20)).toBe("短标题");
  });
});
```

Run:

```bash
pnpm test --run src/pages/Chat/utils/message.test.ts
```

Expected: FAIL，函数未定义。

- [ ] **Step 2: 实现工具函数**

Create: `src/pages/Chat/utils/message.ts`

```ts
import type { Attachment, Message } from "@/types/chat";
import type { ChatCompletionMessage } from "@/api/chat";

export type UserContent = string | Array<
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } }
>;

export const buildUserContent = (
  text: string,
  attachments: Attachment[],
): UserContent => {
  if (attachments.length === 0) return text;
  return [
    { type: "text", text },
    ...attachments.map((att) => ({
      type: "image_url" as const,
      image_url: { url: att.url },
    })),
  ];
};

export const buildCompletionMessages = (
  messages: Message[],
): ChatCompletionMessage[] => {
  const system: ChatCompletionMessage = {
    role: "system",
    content: "You are a helpful assistant.",
  };

  const history = messages.map((msg): ChatCompletionMessage => {
    if (msg.attachments && msg.attachments.length > 0 && msg.role === "user") {
      return {
        role: "user",
        content: [
          { type: "text", text: msg.content },
          ...msg.attachments.map((att) => ({
            type: "image_url" as const,
            image_url: { url: att.url },
          })),
        ],
      };
    }
    return { role: msg.role, content: msg.content };
  });

  return [system, ...history];
};

export const truncateTitle = (text: string, max = 20): string => {
  if (text.length <= max) return text;
  return text.slice(0, max);
};
```

- [ ] **Step 3: 运行测试**

```bash
pnpm test --run src/pages/Chat/utils/message.test.ts
```

Expected: 3 suites, all passed.

- [ ] **Step 4: Commit**

```bash
git add src/pages/Chat/utils/
git commit -m "feat(chat): add message utilities with tests

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 6: 创建 Jotai Atoms

**Files:**
- Create: `src/pages/Chat/atoms/chatAtoms.ts`

- [ ] **Step 1: 创建 atoms**

```ts
import { atom } from "jotai";
import type { Attachment, Message } from "@/types/chat";

export const activeSessionIdAtom = atom<string | null>(null);
export const inputTextAtom = atom("");
export const inputAttachmentsAtom = atom<Attachment[]>([]);
export const streamingMessageAtom = atom<Message | null>(null);
export const connectionStatusAtom = atom<
  "idle" | "connecting" | "streaming"
>("idle");
export const chatErrorAtom = atom<string | null>(null);
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Chat/atoms/chatAtoms.ts
git commit -m "feat(chat): add jotai atoms for chat state

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 7: 创建 React Query Hooks

**Files:**
- Create: `src/pages/Chat/hooks/useSessions.ts`
- Create: `src/pages/Chat/hooks/useMessages.ts`
- Create: `src/pages/Chat/hooks/useChat.ts`

- [ ] **Step 1: useSessions**

```ts
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createSession,
  deleteSession,
  getSessions,
} from "@/api/chat";

const SESSIONS_KEY = ["chat", "sessions"];

export { SESSIONS_KEY };

export const useSessions = () => {
  return useQuery({
    queryKey: SESSIONS_KEY,
    queryFn: getSessions,
  });
};

export const useCreateSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
    },
  });
};

export const useDeleteSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
    },
  });
};
```

- [ ] **Step 2: useMessages**

```ts
import { useQuery } from "@tanstack/react-query";
import { getMessages } from "@/api/chat";

export const MESSAGES_KEY = (sessionId: string) => [
  "chat",
  "sessions",
  sessionId,
  "messages",
];

export const useMessages = (sessionId: string | null) => {
  return useQuery({
    queryKey: sessionId ? MESSAGES_KEY(sessionId) : ["chat", "messages", "empty"],
    queryFn: () => {
      if (!sessionId) return Promise.resolve([]);
      return getMessages(sessionId);
    },
    enabled: Boolean(sessionId),
  });
};
```

- [ ] **Step 3: useChat**

```ts
import { useAtom } from "jotai";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import {
  fetchChatBySSE,
  sendUserMessage,
  updateSessionTitle,
} from "@/api/chat";
import type { Attachment, Message, Session } from "@/types/chat";
import {
  activeSessionIdAtom,
  chatErrorAtom,
  connectionStatusAtom,
  inputAttachmentsAtom,
  inputTextAtom,
  streamingMessageAtom,
} from "../atoms/chatAtoms";
import { buildCompletionMessages, truncateTitle } from "../utils/message";
import { MESSAGES_KEY } from "./useMessages";
import { SESSIONS_KEY } from "./useSessions";

export const useChat = () => {
  const queryClient = useQueryClient();
  const [activeSessionId] = useAtom(activeSessionIdAtom);
  const [, setInputText] = useAtom(inputTextAtom);
  const [, setInputAttachments] = useAtom(inputAttachmentsAtom);
  const [streamingMessage, setStreamingMessage] = useAtom(streamingMessageAtom);
  const [, setConnectionStatus] = useAtom(connectionStatusAtom);
  const [error, setError] = useAtom(chatErrorAtom);

  const sseRef = useRef<ReturnType<typeof fetchChatBySSE> | null>(null);
  const abortedRef = useRef(false);
  const sseFailedRef = useRef(false);

  // 页面卸载时关闭 SSE
  useEffect(() => {
    return () => {
      sseRef.current?.close();
      sseRef.current = null;
    };
  }, []);

  const sendMessage = useCallback(
    async (text: string, attachments: Attachment[]) => {
      if (!activeSessionId) return;
      if (!text.trim() && attachments.length === 0) return;

      setConnectionStatus("connecting");
      setError(null);
      abortedRef.current = false;
      sseFailedRef.current = false;

      try {
        const userMessage = await sendUserMessage(activeSessionId, {
          role: "user",
          content: text,
          attachments,
        });

        // 第一条用户消息自动生成会话标题
        const currentSession = queryClient
          .getQueryData<Session[]>(SESSIONS_KEY)
          ?.find((s) => s.id === activeSessionId);
        if (
          currentSession &&
          (!currentSession.title || currentSession.title === "新会话")
        ) {
          const title = truncateTitle(text || "图片对话");
          try {
            await updateSessionTitle(activeSessionId, title);
          } catch {
            // 标题更新失败不应阻塞对话流程
          }
          queryClient.setQueryData(SESSIONS_KEY, (old: unknown) => {
            const list = Array.isArray(old) ? old : [];
            return list.map((s: Session) =>
              s.id === activeSessionId ? { ...s, title } : s,
            );
          });
        }

        queryClient.setQueryData(
          MESSAGES_KEY(activeSessionId),
          (old: unknown) => {
            const prev = Array.isArray(old) ? old : [];
            return [...prev, userMessage];
          },
        );

        setInputText("");
        setInputAttachments([]);

        const history = queryClient.getQueryData<Message[]>(
          MESSAGES_KEY(activeSessionId),
        );
        const completionMessages = buildCompletionMessages(history ?? []);

        const tempId = `streaming-${Date.now()}`;
        setStreamingMessage({
          id: tempId,
          sessionId: activeSessionId,
          role: "assistant",
          content: "",
          createdAt: new Date().toISOString(),
        });
        setConnectionStatus("streaming");

        sseRef.current = fetchChatBySSE(
          activeSessionId,
          completionMessages,
          (chunk) => {
            sseFailedRef.current = false;
            setStreamingMessage((prev) => {
              if (!prev) return prev;
              return { ...prev, content: prev.content + chunk };
            });
          },
          () => {
            if (abortedRef.current) {
              setStreamingMessage(null);
              setConnectionStatus("idle");
              return;
            }
            setStreamingMessage((final) => {
              if (!final) return null;
              queryClient.setQueryData(
                MESSAGES_KEY(activeSessionId),
                (old: unknown) => {
                  const prev = Array.isArray(old) ? old : [];
                  return [...prev, final];
                },
              );
              return null;
            });
            if (sseFailedRef.current) {
              setError("连接中断，回复可能不完整");
            }
            queryClient.invalidateQueries({ queryKey: SESSIONS_KEY });
            setConnectionStatus("idle");
          },
          () => {
            sseFailedRef.current = true;
          },
        );
      } catch (err) {
        const message = err instanceof Error ? err.message : "发送失败，请重试";
        setError(message);
        setConnectionStatus("idle");
      }
    },
    [
      activeSessionId,
      queryClient,
      setConnectionStatus,
      setError,
      setInputAttachments,
      setInputText,
      setStreamingMessage,
    ],
  );

  const abort = useCallback(() => {
    abortedRef.current = true;
    sseRef.current?.close();
    sseRef.current = null;
    setStreamingMessage(null);
    setConnectionStatus("idle");
  }, [setConnectionStatus, setStreamingMessage]);

  const clearError = useCallback(() => setError(null), [setError]);

  return { sendMessage, abort, streamingMessage, error, clearError };
};
```

- [ ] **Step 4: Commit**

```bash
git add src/pages/Chat/hooks/
git commit -m "feat(chat): add react-query hooks and useChat SSE logic

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Chunk 4: UI 组件

### Task 8: ImageUploader 组件

**Files:**
- Create: `src/pages/Chat/components/ImageUploader.tsx`

- [ ] **Step 1: 实现组件**

```tsx
import { useEffect, useRef, useState, useCallback } from "react";
import { Button, Spin } from "antd";
import {
  CloseOutlined,
  PlusOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { uploadImage } from "@/api/chat";
import type { Attachment } from "@/types/chat";

interface UploadFileItem {
  id: string;
  file: File;
  url: string;
  status: "uploading" | "done" | "error";
  name?: string;
}

interface ImageUploaderProps {
  attachments: Attachment[];
  onChange: (attachments: Attachment[]) => void;
  onUploadingChange?: (isUploading: boolean) => void;
  maxCount?: number;
  maxSize?: number;
  onError?: (message: string) => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export const ImageUploader = ({
  attachments,
  onChange,
  onUploadingChange,
  maxCount = 5,
  maxSize = MAX_FILE_SIZE,
  onError,
}: ImageUploaderProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<UploadFileItem[]>(() =>
    attachments.map((att) => ({
      id: att.id,
      file: new File([], att.name ?? "image"),
      url: att.url,
      status: "done",
      name: att.name,
    })),
  );
  const filesRef = useRef(files);
  filesRef.current = files;

  useEffect(() => {
    onUploadingChange?.(files.some((f) => f.status === "uploading"));
  }, [files, onUploadingChange]);

  useEffect(() => {
    return () => {
      filesRef.current.forEach((f) => {
        if (f.url?.startsWith("blob:")) {
          URL.revokeObjectURL(f.url);
        }
      });
    };
  }, []);

  // 当父级 attachments 变化时同步内部状态（如发送成功后清空）
  useEffect(() => {
    setFiles((prev) => {
      const doneFiles = prev.filter((f) => f.status === "done");
      const matches =
        doneFiles.length === attachments.length &&
        doneFiles.every(
          (f, i) =>
            f.id === attachments[i]?.id && f.url === attachments[i]?.url,
        );
      if (matches) return prev;

      const nonDone = prev.filter((f) => f.status !== "done");
      const nextDone: UploadFileItem[] = attachments.map((att) => ({
        id: att.id,
        file: new File([], att.name ?? "image"),
        url: att.url,
        status: "done",
        name: att.name,
      }));
      return [...nextDone, ...nonDone];
    });
  }, [attachments]);

  const emitDone = useCallback(
    (nextFiles: UploadFileItem[]) => {
      onChange(
        nextFiles
          .filter((f) => f.status === "done")
          .map((f) => ({
            id: f.id,
            type: "image" as const,
            url: f.url,
            name: f.name,
          })),
      );
    },
    [onChange],
  );

  const upload = useCallback(
    async (fileItem: UploadFileItem) => {
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileItem.id ? { ...f, status: "uploading" } : f,
        ),
      );
      try {
        const data = await uploadImage(fileItem.file);
        setFiles((prev) => {
          const next = prev.map((f) =>
            f.id === fileItem.id
              ? { ...f, status: "done" as const, url: data.url }
              : f,
          );
          emitDone(next);
          return next;
        });
      } catch (err) {
        const message =
          err instanceof Error ? err.message : `${fileItem.name} 上传失败`;
        onError?.(message);
        setFiles((prev) =>
          prev.map((f) =>
            f.id === fileItem.id ? { ...f, status: "error" } : f,
          ),
        );
      }
    },
    [emitDone, onError],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length === 0) return;

    const remainingSlots = maxCount - files.length;
    const picked = selected.slice(0, remainingSlots);

    const oversized = picked.filter((f) => f.size > maxSize);
    if (oversized.length > 0) {
      onError?.(`单张图片不能超过 ${maxSize / 1024 / 1024}MB`);
      e.target.value = "";
      return;
    }

    const newFiles: UploadFileItem[] = picked.map((file) => ({
      id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      file,
      url: URL.createObjectURL(file),
      status: "uploading",
      name: file.name,
    }));

    setFiles((prev) => [...prev, ...newFiles]);
    newFiles.forEach((f) => upload(f));
    e.target.value = "";
  };

  const handleRemove = (id: string) => {
    setFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.url?.startsWith("blob:")) {
        URL.revokeObjectURL(target.url);
      }
      const next = prev.filter((f) => f.id !== id);
      emitDone(next);
      return next;
    });
  };

  const handleRetry = (id: string) => {
    const fileItem = files.find((f) => f.id === id);
    if (fileItem) upload(fileItem);
  };

  return (
    <div className="flex flex-wrap gap-2 items-center">
      {files.map((file) => (
        <div key={file.id} className="relative">
          <img
            src={file.url}
            alt={file.name ?? "attachment"}
            className="w-16 h-16 object-cover rounded border border-[var(--border)]"
          />
          {file.status === "uploading" && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 rounded">
              <Spin size="small" />
            </div>
          )}
          {file.status === "error" && (
            <button
              type="button"
              onClick={() => handleRetry(file.id)}
              className="absolute inset-0 flex items-center justify-center bg-red-500/80 rounded text-white text-xs"
            >
              <ReloadOutlined />
            </button>
          )}
          <button
            type="button"
            onClick={() => handleRemove(file.id)}
            className="absolute -top-2 -right-2 w-5 h-5 flex items-center justify-center bg-white rounded-full shadow text-xs"
          >
            <CloseOutlined />
          </button>
        </div>
      ))}
      {files.length < maxCount && (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="text"
            icon={<PlusOutlined />}
            onClick={() => inputRef.current?.click()}
          >
            图片
          </Button>
        </>
      )}
    </div>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Chat/components/ImageUploader.tsx
git commit -m "feat(chat): add ImageUploader component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 9: ChatInput 组件

**Files:**
- Create: `src/pages/Chat/components/ChatInput.tsx`

- [ ] **Step 1: 实现组件**

```tsx
import { Button, Input, Alert } from "antd";
import { SendOutlined } from "@ant-design/icons";
import { useAtom } from "jotai";
import { useState } from "react";
import type { Attachment } from "@/types/chat";
import { ImageUploader } from "./ImageUploader";
import {
  connectionStatusAtom,
  inputAttachmentsAtom,
  inputTextAtom,
} from "../atoms/chatAtoms";

interface ChatInputProps {
  onSend: (text: string, attachments: Attachment[]) => void;
  error?: string | null;
  onClearError?: () => void;
  sessionId?: string | null;
}

export const ChatInput = ({
  onSend,
  error,
  onClearError,
  sessionId,
}: ChatInputProps) => {
  const [text, setText] = useAtom(inputTextAtom);
  const [attachments, setAttachments] = useAtom(inputAttachmentsAtom);
  const [status] = useAtom(connectionStatusAtom);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const isStreaming = status === "streaming" || status === "connecting";
  const displayError = error ?? imageError;

  const handleSend = () => {
    if (isStreaming || isUploading) return;
    onClearError?.();
    setImageError(null);
    onSend(text, attachments);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleAttachmentsChange = (next: Attachment[]) => {
    setImageError(null);
    setAttachments(next);
  };

  const canSend =
    !isStreaming &&
    !isUploading &&
    (text.trim().length > 0 || attachments.length > 0);

  return (
    <div className="border-t border-[var(--border)] bg-[var(--bg)] p-4">
      {displayError && (
        <Alert
          message={displayError}
          type="error"
          showIcon
          closable
          onClose={() => {
            onClearError?.();
            setImageError(null);
          }}
          className="mb-2"
        />
      )}
      <ImageUploader
        key={sessionId ?? "empty"}
        attachments={attachments}
        onChange={handleAttachmentsChange}
        onUploadingChange={setIsUploading}
        maxCount={5}
        onError={setImageError}
      />
      <div className="flex gap-2 mt-2">
        <Input.TextArea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="输入消息，Shift+Enter 换行..."
          autoSize={{ minRows: 1, maxRows: 6 }}
          disabled={isStreaming}
          className="flex-1"
        />
        <Button
          type="primary"
          icon={<SendOutlined />}
          disabled={!canSend}
          onClick={handleSend}
          loading={isStreaming}
        />
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Chat/components/ChatInput.tsx
git commit -m "feat(chat): add ChatInput component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 10: MessageItem 组件

**Files:**
- Create: `src/pages/Chat/components/MessageItem.tsx`

- [ ] **Step 1: 实现组件**

```tsx
import { useEffect, useState } from "react";
import Markdown from "react-markdown";
import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { oneLight } from "react-syntax-highlighter/dist/esm/styles/prism";
import { oneDark } from "react-syntax-highlighter/dist/esm/styles/prism";
import type { Message } from "@/types/chat";

const useDarkMode = () => {
  const [isDark, setIsDark] = useState(
    window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false,
  );

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = (e: MediaQueryListEvent) => setIsDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return isDark;
};

export const MessageItem = ({ message }: { message: Message }) => {
  const isUser = message.role === "user";
  const isDark = useDarkMode();
  const codeStyle = isDark ? oneDark : oneLight;

  return (
    <div
      className={`flex gap-3 py-4 ${
        isUser ? "flex-row-reverse" : "flex-row"
      }`}
    >
      <div
        className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm shrink-0 ${
          isUser ? "bg-[var(--accent)]" : "bg-gray-400"
        }`}
      >
        {isUser ? "U" : "AI"}
      </div>
      <div
        className={`max-w-[80%] rounded-2xl px-4 py-3 ${
          isUser
            ? "bg-[var(--accent-bg)] text-[var(--text-h)] rounded-br-none"
            : "bg-[var(--social-bg)] text-[var(--text)] rounded-bl-none"
        }`}
      >
        {message.attachments && message.attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {message.attachments.map((att) => (
              <img
                key={att.id}
                src={att.url}
                alt={att.name ?? "attachment"}
                className="max-w-[200px] max-h-[200px] rounded object-cover"
              />
            ))}
          </div>
        )}
        {isUser ? (
          <div className="whitespace-pre-wrap">{message.content}</div>
        ) : (
          <Markdown
            components={{
              code({ node, children, className, ...rest }) {
                const match = /language-(\w+)/.exec(className ?? "");
                return match ? (
                  <SyntaxHighlighter
                    style={codeStyle}
                    language={match[1]}
                    PreTag="div"
                    {...rest}
                  >
                    {String(children).replace(/\n$/, "")}
                  </SyntaxHighlighter>
                ) : (
                  <code className={className} {...rest}>
                    {children}
                  </code>
                );
              },
            }}
          >
            {message.content}
          </Markdown>
        )}
      </div>
    </div>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Chat/components/MessageItem.tsx
git commit -m "feat(chat): add MessageItem with markdown rendering

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 11: MessageList 组件

**Files:**
- Create: `src/pages/Chat/components/MessageList.tsx`

- [ ] **Step 1: 实现组件**

```tsx
import { useEffect, useRef } from "react";
import { Alert, Button, Empty, Spin } from "antd";
import type { Message } from "@/types/chat";
import { MessageItem } from "./MessageItem";

interface MessageListProps {
  messages: Message[];
  streamingMessage: Message | null;
  isLoading: boolean;
  error?: Error | null;
  onRetry?: () => void;
}

export const MessageList = ({
  messages,
  streamingMessage,
  isLoading,
  error,
  onRetry,
}: MessageListProps) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingMessage]);

  const displayMessages = streamingMessage
    ? [...messages, streamingMessage]
    : messages;

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        <Alert
          message="加载历史消息失败"
          description={error.message}
          type="error"
          showIcon
          className="mb-4 max-w-md"
        />
        <Button onClick={onRetry}>重试</Button>
      </div>
    );
  }

  if (displayMessages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Empty description="新建会话开始聊天" />
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-4">
      {displayMessages.map((msg) => (
        <MessageItem key={msg.id} message={msg} />
      ))}
      <div ref={bottomRef} />
    </div>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Chat/components/MessageList.tsx
git commit -m "feat(chat): add MessageList component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 12: ChatHeader 组件

**Files:**
- Create: `src/pages/Chat/components/ChatHeader.tsx`

- [ ] **Step 1: 实现组件**

```tsx
import { Button } from "antd";
import { MenuOutlined } from "@ant-design/icons";
import type { Session } from "@/types/chat";

interface ChatHeaderProps {
  session: Session | null;
  onToggleSidebar: () => void;
}

export const ChatHeader = ({ session, onToggleSidebar }: ChatHeaderProps) => {
  return (
    <header className="h-14 border-b border-[var(--border)] flex items-center px-4 justify-between bg-[var(--bg)]">
      <div className="flex items-center gap-3">
        <Button
          type="text"
          icon={<MenuOutlined />}
          onClick={onToggleSidebar}
          className="md:hidden"
        />
        <h1 className="text-base font-medium text-[var(--text-h)]">
          {session?.title ?? "新会话"}
        </h1>
      </div>
      <div className="text-sm text-[var(--text)]">deepseek-v4-pro</div>
    </header>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Chat/components/ChatHeader.tsx
git commit -m "feat(chat): add ChatHeader component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 13: ChatSidebar 组件

**Files:**
- Create: `src/pages/Chat/components/ChatSidebar.tsx`

- [ ] **Step 1: 实现组件**

```tsx
import { Button, Spin, Alert } from "antd";
import { PlusOutlined, DeleteOutlined, ReloadOutlined } from "@ant-design/icons";
import type { Session } from "@/types/chat";

interface ChatSidebarProps {
  sessions: Session[];
  activeSessionId: string | null;
  isLoading: boolean;
  error?: Error | null;
  onRetry?: () => void;
  onCreate: () => void;
  onSelect: (id: string) => void;
  onDelete: (id: string) => void;
}

export const ChatSidebar = ({
  sessions,
  activeSessionId,
  isLoading,
  error,
  onRetry,
  onCreate,
  onSelect,
  onDelete,
}: ChatSidebarProps) => {
  return (
    <aside className="w-full h-full bg-[var(--social-bg)] border-r border-[var(--border)] flex flex-col">
      <div className="p-4 border-b border-[var(--border)]">
        <Button
          type="primary"
          icon={<PlusOutlined />}
          block
          onClick={onCreate}
        >
          新会话
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="flex justify-center py-4">
            <Spin />
          </div>
        ) : error ? (
          <div className="p-2">
            <Alert
              message="加载会话失败"
              description={error.message}
              type="error"
              showIcon
              action={
                <Button size="small" icon={<ReloadOutlined />} onClick={onRetry}>
                  重试
                </Button>
              }
            />
          </div>
        ) : (
          sessions.map((session) => (
            <div
              key={session.id}
              onClick={() => onSelect(session.id)}
              className={`group flex items-center justify-between p-3 rounded-lg cursor-pointer mb-1 ${
                activeSessionId === session.id
                  ? "bg-[var(--accent-bg)]"
                  : "hover:bg-[var(--bg)]"
              }`}
            >
              <span className="truncate flex-1 text-sm text-[var(--text-h)]">
                {session.title || "新会话"}
              </span>
              <Button
                type="text"
                size="small"
                danger
                icon={<DeleteOutlined />}
                className="opacity-0 group-hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(session.id);
                }}
              />
            </div>
          ))
        )}
      </div>
    </aside>
  );
};
```

- [ ] **Step 2: Commit**

```bash
git add src/pages/Chat/components/ChatSidebar.tsx
git commit -m "feat(chat): add ChatSidebar component

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

## Chunk 5: 页面组合、路由与验收

### Task 14: Chat 页面容器

**Files:**
- Create: `src/pages/Chat/index.tsx`
- Create: `src/pages/Chat/index.module.scss`

- [ ] **Step 1: 创建页面容器**

```tsx
import { useState } from "react";
import { Drawer } from "antd";
import { useAtom } from "jotai";
import { ChatSidebar } from "./components/ChatSidebar";
import { ChatHeader } from "./components/ChatHeader";
import { MessageList } from "./components/MessageList";
import { ChatInput } from "./components/ChatInput";
import {
  activeSessionIdAtom,
  inputAttachmentsAtom,
  inputTextAtom,
} from "./atoms/chatAtoms";
import { useSessions, useCreateSession, useDeleteSession } from "./hooks/useSessions";
import { useMessages } from "./hooks/useMessages";
import { useChat } from "./hooks/useChat";
import styles from "./index.module.scss";

export const Chat = () => {
  const [activeSessionId, setActiveSessionId] = useAtom(activeSessionIdAtom);
  const [, setInputText] = useAtom(inputTextAtom);
  const [, setInputAttachments] = useAtom(inputAttachmentsAtom);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const {
    data: sessions = [],
    isLoading: sessionsLoading,
    error: sessionsError,
    refetch: refetchSessions,
  } = useSessions();
  const {
    data: messages = [],
    isLoading: messagesLoading,
    error: messagesError,
    refetch: refetchMessages,
  } = useMessages(activeSessionId);
  const createSession = useCreateSession();
  const deleteSession = useDeleteSession();
  const { sendMessage, abort, streamingMessage, error, clearError } = useChat();

  const activeSession = sessions.find((s) => s.id === activeSessionId) ?? null;

  const handleCreate = () => {
    createSession.mutate(undefined, {
      onSuccess: (session) => {
        setActiveSessionId(session.id);
        setInputText("");
        setInputAttachments([]);
        setSidebarOpen(false);
      },
    });
  };

  const handleSelect = (id: string) => {
    if (id === activeSessionId) return;
    abort();
    setActiveSessionId(id);
    setInputText("");
    setInputAttachments([]);
    setSidebarOpen(false);
  };

  const handleDelete = (id: string) => {
    deleteSession.mutate(id, {
      onSuccess: () => {
        if (id === activeSessionId) {
          abort();
          setActiveSessionId(null);
          setInputText("");
          setInputAttachments([]);
        }
      },
    });
  };

  return (
    <div className={styles.chat}>
      <div className={styles.sidebar}>
        <ChatSidebar
          sessions={sessions}
          activeSessionId={activeSessionId}
          isLoading={sessionsLoading}
          error={sessionsError}
          onRetry={refetchSessions}
          onCreate={handleCreate}
          onSelect={handleSelect}
          onDelete={handleDelete}
        />
      </div>
      <Drawer
        title="会话列表"
        placement="left"
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        className="md:hidden"
        width={280}
      >
        <ChatSidebar
          sessions={sessions}
          activeSessionId={activeSessionId}
          isLoading={sessionsLoading}
          error={sessionsError}
          onRetry={refetchSessions}
          onCreate={handleCreate}
          onSelect={handleSelect}
          onDelete={handleDelete}
        />
      </Drawer>
      <div className={styles.main}>
        <ChatHeader
          session={activeSession}
          onToggleSidebar={() => setSidebarOpen(true)}
        />
        <MessageList
          messages={messages}
          streamingMessage={streamingMessage}
          isLoading={messagesLoading}
          error={messagesError}
          onRetry={refetchMessages}
        />
        <ChatInput
          onSend={sendMessage}
          error={error}
          onClearError={clearError}
          sessionId={activeSessionId}
        />
      </div>
    </div>
  );
};
```

- [ ] **Step 2: 创建样式文件**

```scss
.chat {
  display: grid;
  grid-template-columns: 280px 1fr;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: var(--bg);
}

.sidebar {
  display: none;
}

@media (min-width: 768px) {
  .sidebar {
    display: block;
  }
}

.main {
  display: grid;
  grid-template-rows: 56px 1fr auto;
  min-width: 0;
  overflow: hidden;
}
```

- [ ] **Step 3: Commit**

```bash
git add src/pages/Chat/index.tsx src/pages/Chat/index.module.scss
git commit -m "feat(chat): add Chat page container

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 15: 注册 /chat 路由

**Files:**
- Modify: `src/router/index.tsx`

- [ ] **Step 1: 修改路由**

```tsx
import { createBrowserRouter } from "react-router-dom";
import { Layout } from "@/pages/Layout";
import { Canvas } from "@/pages/Canvas";
import { Login } from "@/pages/login";
import { Chat } from "@/pages/Chat";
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
        path: "chat",
        element: <Chat />,
      },
      {
        path: "canvas",
        element: <Canvas />,
      },
      {
        path: "login",
        element: <Login />,
      },
    ],
  },
]);

export default router;
```

- [ ] **Step 2: Commit**

```bash
git add src/router/index.tsx
git commit -m "feat(router): add /chat route

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 16: 类型检查与构建验证

**Files:**
- 所有新增/修改文件

- [ ] **Step 1: 运行 TypeScript 检查**

```bash
pnpm build
```

Expected: 无类型错误，build 成功。

- [ ] **Step 2: 运行 lint**

```bash
pnpm lint
```

Expected: 无 lint 错误。

- [ ] **Step 3: 运行单元测试**

```bash
pnpm test --run
```

Expected: 全部通过。

- [ ] **Step 4: Commit（如修复了问题）**

如果有修复：

```bash
git add .
git commit -m "fix: resolve type and lint issues

Co-Authored-By: Claude Opus 4.8 <noreply@anthropic.com>"
```

---

### Task 17: 手动验收清单

**Files:**
- 无文件改动

- [ ] **Step 1: 启动开发服务器**

```bash
pnpm dev
```

- [ ] **Step 2: 访问 http://localhost:5173/chat**

Expected: 页面加载，显示空状态。

- [ ] **Step 3: 新建会话**

Expected: 左侧出现新会话项，右侧清空。

- [ ] **Step 4: 发送纯文本消息**

Expected: 用户消息出现在右侧；AI 流式回复逐步出现。

- [ ] **Step 5: 发送带图片消息（最多 5 张）**

Expected: 图片正常预览和发送；AI 能基于图片回复（取决于后端多模态支持）。

- [ ] **Step 6: 切换会话**

Expected: 历史消息加载正确；如果正在流式，旧 SSE 被 abort。

- [ ] **Step 7: 删除会话**

Expected: 列表刷新；若删除当前会话，右侧回到空状态。

- [ ] **Step 8: 刷新页面**

Expected: 会话列表保留（来自后端）。

---

## 附录：后端接口参考

本计划假设后端按设计文档实现以下接口：

| 方法 | 路径 | 说明 |
|---|---|---|
| `GET` | `/api/chat/sessions` | 会话列表 |
| `POST` | `/api/chat/sessions` | 创建会话 |
| `DELETE` | `/api/chat/sessions/:id` | 删除会话 |
| `GET` | `/api/chat/sessions/:id/messages` | 历史消息 |
| `POST` | `/api/chat/sessions/:id/messages` | 保存用户消息 |
| `PUT` | `/api/chat/sessions/:id` | 更新会话标题 |
| `POST` | `/api/upload` | 图片上传 |
| `POST` | `/deep-seek/chat/completions` | SSE 流式回复，请求体需支持 `sessionId` |

如果后端接口未就绪，可先使用 MSW 或硬编码 mock 数据完成前端开发。

