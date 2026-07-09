# Agent 对话页面设计文档

**日期：** 2026-07-08  
**范围：** `my-react-app` 前端项目新增 `/chat` 通用 AI 聊天页面  
**方案：** 组件化 + Jotai 状态管理（方案 B）

---

## 1. 目标与范围

为 `my-react-app` 增加一个类似 ChatGPT / Claude 的通用 AI 对话页面，支持：

- 左侧会话历史列表，右侧对话区。
- 流式（SSE）显示 AI 回复。
- Markdown 渲染与代码块高亮。
- 图片附件上传，单条消息最多 5 张图。
- 会话与消息持久化到后端。

不在本期范围内的功能：复制/重新生成/停止生成按钮、模型切换、深色/浅色手动切换、文件（非图片）上传、Tool Use。

---

## 2. 架构与路由

### 2.1 路由

- 新增 `/chat` 路由，指向 `src/pages/Chat/index.tsx`。
- 聊天页独立全屏，不使用现有 `Layout` / `Header`，避免顶部 64px 占用。
- 登录态仍由全局 `App` 组件的拦截器保护。

### 2.2 页面布局

- 整体采用 CSS Grid：`grid-cols-[280px_1fr]`（桌面端）。
- 左侧 `ChatSidebar`：会话列表 + 新建会话按钮。
- 右侧分上下：`MessageList`（滚动区） + `ChatInput`（固定在底部）。
- 移动端：Sidebar 变成可滑出的抽屉（使用 Ant Design `Drawer`）。

### 2.3 技术栈

- React 19 + TypeScript + Vite
- 样式：Tailwind CSS v4 + SCSS module（与项目一致）
- UI 组件：Ant Design 6
- 状态：Jotai（客户端状态）+ React Query（服务端状态）
- Markdown：`react-markdown` + `react-syntax-highlighter`
- 流式响应：复用现有 `RobustSSEClient`

---

## 3. 数据模型与接口约定

### 3.1 类型定义

```ts
interface Session {
  id: string;
  title: string;          // 可自动生成，如第一条用户消息前 20 字
  createdAt: string;
  updatedAt: string;
}

interface Attachment {
  id: string;
  type: "image";
  url: string;            // 上传后返回的 URL
  name?: string;
}

interface Message {
  id: string;
  sessionId: string;
  role: "user" | "assistant" | "system";
  content: string;
  attachments?: Attachment[];
  createdAt: string;
}
```

### 3.2 REST 接口

| 方法 | 路径 | 说明 |
|---|---|---|
| `GET` | `/api/chat/sessions` | 会话列表，按 `updatedAt` 倒序 |
| `POST` | `/api/chat/sessions` | 创建新会话，返回空会话 |
| `PUT` | `/api/chat/sessions/:id` | 更新会话标题（如自动根据首条消息生成） |
| `GET` | `/api/chat/sessions/:id/messages` | 某会话的历史消息 |
| `DELETE` | `/api/chat/sessions/:id` | 删除会话 |
| `POST` | `/api/upload` | 上传图片，返回 `{ url, id }` |

### 3.3 SSE 接口

复用现有 `/deep-seek/chat/completions`，请求头携带与 REST 相同的 `Authorization: Bearer <token>`，请求体中增加 `sessionId`：

```ts
{
  model: "deepseek-v4-pro",
  sessionId: "xxx",           // 用于后端持久化 assistant 回复
  messages: [                 // system + 历史 user/assistant + 当前 user
    { role: "user", content: "..." }
  ],
  think: { type: "enabled" },
  reasoning_effort: "high",
  stream: true
}
```

### 3.4 发送消息流程

1. 用户点击发送 → 先 `POST /api/chat/sessions/:id/messages` 保存用户消息。
2. 建立 SSE，把 `sessionId` 和合并后的 `messages` 传给后端。
3. 后端流式返回内容，同时用 `sessionId` 持久化 assistant 消息。
4. 前端在本地拼接流式内容，SSE 结束后把完整消息加入缓存。

### 3.5 图片附件

- 用户选择图片 → `POST /api/upload` → 拿到 `url`。
- 随用户消息一起 `POST /api/chat/sessions/:id/messages`。
- 多模态 content 格式按模型要求转换（如 OpenAI 兼容格式： `{ type: "image_url", image_url: { url } }`）。

---

## 4. 组件拆分

```
src/pages/Chat/
├── index.tsx              # 页面容器，布局组合
├── components/
│   ├── ChatSidebar.tsx    # 左侧会话列表 + 新建/删除
│   ├── ChatHeader.tsx     # 顶部标题/当前会话信息
│   ├── MessageList.tsx    # 消息滚动容器 + 加载状态
│   ├── MessageItem.tsx    # 单条消息渲染
│   ├── ChatInput.tsx      # 输入框 + 图片上传 + 发送
│   └── ImageUploader.tsx  # 图片预览/删除
├── atoms/
│   └── chatAtoms.ts       # Jotai atoms
├── hooks/
│   ├── useChat.ts         # 发送消息、流式处理
│   └── useSessions.ts     # 会话 CRUD
└── utils/
    └── message.ts         # 消息格式化、content 转换
```

### 组件职责

| 组件 | 职责 |
|---|---|
| `Chat` (`index.tsx`) | 页面级 Grid 布局，组合 Sidebar + 主聊天区。不持有业务状态。 |
| `ChatSidebar` | 展示会话列表；处理新建、删除、切换会话。 |
| `ChatHeader` | 当前会话标题、模型信息、移动端 Sidebar 切换按钮。 |
| `MessageList` | 消息列表容器，自动滚动到底部，显示 loading / empty。 |
| `MessageItem` | 渲染单条消息：头像、内容（Markdown）、图片附件。 |
| `ChatInput` | 多行文本输入、Enter 发送 / Shift+Enter 换行、图片上传按钮、发送按钮状态。 |
| `ImageUploader` | 选择图片、本地预览、限制 5 张、显示删除按钮。 |

### 边界原则

- `MessageItem` 只接收一条 `Message`，不感知会话。
- `ChatInput` 只负责收集用户输入，通过回调把 `{ text, attachments }` 交给父级。
- `MessageList` 不感知 SSE，只负责渲染 `messages` 数组和流式中的 `pendingMessage`。

---

## 5. 状态管理

### 5.1 Jotai Atoms

```ts
// atoms/chatAtoms.ts
export const activeSessionIdAtom = atom<string | null>(null);
export const inputTextAtom = atom("");
export const inputAttachmentsAtom = atom<Attachment[]>([]);
export const streamingMessageAtom = atom<Message | null>(null);
export const connectionStatusAtom = atom<"idle" | "connecting" | "streaming">("idle");
```

### 5.2 React Query Keys

```ts
const sessionsKey = ["chat", "sessions"];
const messagesKey = (sessionId: string) => ["chat", "sessions", sessionId, "messages"];
```

### 5.3 拆分理由

- `activeSessionIdAtom`：切换会话时触发消息列表重新加载。
- `inputTextAtom` / `inputAttachmentsAtom`：输入区本地状态，发送后清空。
- `streamingMessageAtom`：SSE 过程中产生的临时 assistant 消息。
- `connectionStatusAtom`：控制输入框禁用、发送按钮状态等。

服务端状态走 React Query；客户端临时状态走 Jotai。

---

## 6. 核心数据流

### 6.1 进入页面

用户访问 `/chat` → `activeSessionIdAtom` 为 null → 显示空状态“新建会话开始聊天”。

### 6.2 新建会话

点击“新会话” → `POST /api/chat/sessions` → 设置 `activeSessionIdAtom` → React Query 重新拉取会话列表。

### 6.3 发送消息

用户输入文字 + 选择图片 → `ChatInput` 回调 → `useChat.sendMessage`：

1. `POST /api/upload` 上传图片，得到 URL。
2. `POST /api/chat/sessions/:id/messages` 保存用户消息。
3. React Query 本地缓存 optimistic update。
4. 建立 SSE `/deep-seek/chat/completions`。
5. 初始化 `streamingMessageAtom`。
6. 每收到 chunk，追加到 `streamingMessageAtom.content`。
7. SSE 结束：把流式消息加入 Query 缓存，清空 `streamingMessageAtom`，重置连接状态。

### 6.4 切换会话

点击 Sidebar 某会话 → 如果正在流式则先 `abort` SSE → 设置 `activeSessionIdAtom` → 重新拉取 messages → 清空输入框和图片。

### 6.5 删除会话

点击删除 → `DELETE /api/chat/sessions/:id` → 若删的是当前会话，清空 `activeSessionIdAtom` → React Query 失效并重新拉取列表。

---

## 7. 错误处理

| 场景 | 处理方式 |
|---|---|
| 获取会话列表失败 | MessageList 区域显示错误提示 + 重试按钮。 |
| 获取历史消息失败 | 聊天区顶部显示错误横幅，点击重试。 |
| 发送用户消息失败 | 保留输入框内容，提示“发送失败，请重试”。 |
| 图片上传失败 | 单张图片显示错误状态，可单独重新上传或删除。 |
| SSE 连接失败 | `RobustSSEClient` 自动重连；超过最大重试次数后提示“连接中断”。 |
| SSE 返回 401/403 | 走全局事件总线 `http:unauthorized`，跳转登录。 |

### 前端防御

- 空文本且无图片时禁止发送。
- 图片超过 5 张提示；单张大小前端可先限制 5MB。
- 用户消息保存成功后，再启动 SSE。
- SSE 组件卸载或切会话时调用 `client.close()`，防止内存泄漏和错写内容。

### 用户体验

- 发送按钮显示 spinner，输入框临时禁用。
- 流式中断时保留已生成内容作为 assistant 消息（可能不完整），用户可继续对话。

---

## 8. 依赖与测试

### 8.1 新增依赖

```json
{
  "react-markdown": "^9.0.0",
  "react-syntax-highlighter": "^15.5.0",
  "@types/react-syntax-highlighter": "^15.5.0"
}
```

### 8.2 测试策略

- 单元测试重点：`utils/message.ts`（多模态 content 组装、会话标题截取）。
- 集成测试：发送消息后消息列表增加、SSE 结束时 assistant 消息出现。
- 手动验收：
  1. 新建会话 → 发送纯文本 → 看到流式回复。
  2. 发送带 5 张图片的消息 → 图片正常预览和发送。
  3. 切换会话 → 历史消息正确加载。
  4. 删除会话 → 列表刷新，当前会话正确重置。
  5. 刷新页面 → 会话列表保留。

### 8.3 兼容性

- 复用现有 `RobustSSEClient`，无需改动。
- 深色模式沿用 `index.css` 的 `prefers-color-scheme`，Markdown 代码块需额外适配 dark token。

---

## 9. 不在本期范围

- 复制/重新生成/停止生成按钮
- 模型切换选择器
- 深色/浅色手动切换
- 非图片文件上传
- Tool Use / Function Calling
- 消息编辑、分支对话

---

## 10. 决策记录

| 决策 | 选择 | 理由 |
|---|---|---|
| 实现方案 | 组件化 + Jotai | 边界清晰、可维护、便于后续扩展 |
| 页面形式 | 独立全屏 `/chat` | 类似 ChatGPT，沉浸式体验 |
| 后端接口 | REST + SSE 混合 | 复用现有 SSE，历史会话用 REST |
| 历史持久化 | 后端数据库 | 换设备可同步 |
| 附件 | 图片，最多 5 张 | 满足多模态需求，控制复杂度 |

