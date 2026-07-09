# Agent 页面设计文档

## 1. 项目背景

`my-react-app` 是一个基于 Vite + React 19 + TypeScript 的前端项目，已集成 Tailwind CSS 4、Ant Design 6、React Router 7、React Query、Jotai 和 XYFlow。项目现有页面包括 `Layout`（含通用 Header）、`Canvas`（流程图）和 `Login`。

本设计为项目新增一个**完全独立的 Agent 对话页面**，通过独立路由 `/agent` 访问，拥有独立的暗色主题布局，不与现有 `Layout` 共享 Header。

## 2. 设计目标

- 提供类似 ChatGPT/Claude 的 AI 对话体验。
- 支持会话历史管理、文件/图片上传、SSE 流式输出。
- 保持与项目现有技术栈一致，复用已有基础设施。
- 页面级代码自包含，便于后续维护、测试和复用。

## 3. 架构设计

### 3.1 路由结构

在 `src/router/index.tsx` 中新增 `/agent` 路由，作为 `App` 组件下的独立子路由：

```tsx
{
  path: "agent",
  element: <AgentPage />,
}
```

`AgentPage` 不进入现有 `Layout`，但保留全局上下文（`ConfigProvider`、`QueryClientProvider`、`AntdApp`）。

### 3.2 目录结构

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
```

项目级新增：

```
src/hooks/useSSEStream.ts  # 通用 SSE 流式请求 hook
```

### 3.3 隔离原则

- `src/pages/agent/` 内部不引用 `src/pages/Layout` 或 `src/pages/Canvas`。
- 只复用项目级公共资源：`request.ts`、事件总线、通用 types。
- 自定义 SSE 逻辑封装为项目级 hook，未来其他页面可复用。

## 4. 视觉设计

### 4.1 整体布局

- 左侧：`Sidebar` 会话历史（默认展开，宽度 260px，支持收起）
- 右侧：`ChatWindow` 聊天主区域
  - 顶部：页面标题「AI 助手」
  - 中部：消息列表
  - 底部：`InputArea` 输入区

### 4.2 暗色主题

使用 Tailwind CSS `dark` 模式类名，在 `AgentLayout` 根节点添加 `dark` 类。主要色值：

| 用途 | 色值 |
|------|------|
| 页面背景 | `#0b0f19` |
| 卡片/输入框背景 | `#1f2937` |
| 边框 | `#374151` |
| 用户气泡 | `#2563eb` |
| Agent 气泡 | `#1f2937` |
| 主文字 | `#f9fafb` |
| 次要文字 | `#9ca3af` |

### 4.3 输入框

- 多行自动增高输入框，最大高度 5 行，超出后滚动。
- 圆角 16px（大圆角）。
- 占位文案：「有问题尽管问我…」。
- 附件按钮在输入框左侧一体化设计。
- 发送按钮为输入框右下角内嵌圆形图标（➤），无文字。
- 输入框右侧无独立按钮。

### 4.4 消息气泡

- 气泡式消息，用户右对齐，Agent 左对齐。
- 双方都显示头像。
- 统一大圆角（16px）。
- 消息正文字号 15px。
- 不显示消息发送时间。

### 4.5 代码块

- Markdown 代码块支持语法高亮，使用 `react-syntax-highlighter`。
- 暗色代码主题（如 `oneDark`）。
- 每个代码块右上角显示复制按钮。

## 5. 组件设计

### 5.1 Sidebar

- 顶部「+ 新会话」按钮。
- 会话列表展示标题、消息数/时间、当前会话高亮。
- 会话标题按首条用户消息自动生成（取前 20 字），支持编辑。
- hover 会话项显示删除图标，点击后 Modal 二次确认删除。
- 侧边栏右上角提供收起/展开按钮。

### 5.2 ChatWindow

- 空状态显示欢迎页：欢迎语 + 3 个技术向示例问题卡片。
- 示例问题点击后自动填入输入框并发送。
- 消息列表智能滚动：发送消息和流式输出时自动滚底，用户手动上滑后暂停自动滚动。
- 等待 Agent 响应时显示闪烁光标/骨架屏。

### 5.3 MessageBubble

- 区分用户消息和 Agent 消息。
- 用户消息气泡右上角显示重发图标，点击后重新发送该消息并替换后续回答。
- Agent 消息支持整体复制。
- 文件消息：图片显示缩略图，点击放大；文档/代码文件显示文件卡片。

### 5.4 InputArea

- 多行文本输入，支持 Enter 发送、Shift+Enter 换行。
- 空输入或仅空格时禁止发送。
- 点击附件图标选择文件，上传后在输入框上方显示文件预览，可删除。
- 发送过程中发送按钮显示 loading 动画并禁用。
- 支持停止生成（流式输出时）。

### 5.5 EmptyState

- 欢迎语：「你好！我是你的 AI 助手，有什么可以帮你的吗？」
- 3 个技术向示例问题：
  1. 帮我写一段 React 组件代码
  2. 解释一下 SSE 流式接口
  3. 如何优化前端性能

## 6. 数据流

```
用户输入 / 选择示例问题 / 点击重发
        ↓
InputArea 更新 draft（Jotai）
        ↓
点击发送图标
        ↓
useAgentChat.createMessage({ text, files })
        ↓
先上传文件（如有）→ POST /api/upload
        ↓
本地添加用户消息到当前会话
        ↓
调用 useSSEStream('/api/agent/chat', { conversationId, messages })
        ↓
SSE 流逐字追加到 Agent 消息
        ↓
流结束 → 消息完整保存，关闭连接
```

### 6.1 Jotai Atoms

| Atom | 说明 |
|------|------|
| `currentConversationIdAtom` | 当前会话 ID |
| `conversationsAtom` | 会话列表（标题、ID、最后更新时间） |
| `messagesAtom` | 当前会话消息数组 |
| `draftAtom` | 输入框草稿 |
| `isStreamingAtom` | 是否正在流式输出 |
| `uploadingFilesAtom` | 待发送文件预览列表 |

### 6.2 状态持久化

会话历史仅保存在 Jotai 内存中，页面刷新后通过后端接口重新拉取。不写入 `localStorage`。

## 7. 接口契约

### 7.1 通用响应格式

```ts
interface JsonResponse<T> {
  code: number;
  data: T;
  msg: string;
}
```

### 7.2 接口列表

| 接口 | 方法 | 请求 | 响应 | 说明 |
|------|------|------|------|------|
| `GET /api/agent/conversations` | - | - | `JsonResponse<Conversation[]>` | 获取历史会话列表 |
| `GET /api/agent/conversations/:id/messages` | - | - | `JsonResponse<Message[]>` | 获取某会话消息 |
| `POST /api/agent/conversations` | - | `{ title?: string }` | `JsonResponse<Conversation>` | 新建会话 |
| `DELETE /api/agent/conversations/:id` | - | - | `JsonResponse<null>` | 删除会话 |
| `POST /api/upload` | `multipart/form-data` | `file` | `JsonResponse<{ url: string; name: string }>` | 通用文件上传 |
| `POST /api/agent/chat` | `application/json` | `{ conversationId: string; messages: Message[] }` | SSE 流 | Agent 对话 |

### 7.3 SSE 数据格式

每次推送一行：

```
data: {"chunk": "文本片段"}
```

结束标记：

```
data: [DONE]
```

### 7.4 类型定义

```ts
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
```

## 8. 错误处理

| 场景 | 处理方式 |
|------|----------|
| 文件上传失败 | 在文件预览卡片上显示错误提示，可删除重试 |
| SSE 连接失败（非 401/403） | 通过事件总线 `http:error` 提示用户，**仅提示，不重试** |
| SSE 返回 401/403 | 触发全局登录过期，跳转 `/login` |
| 获取历史会话失败 | 侧边栏显示空状态 + 重试按钮 |
| 获取单会话消息失败 | 聊天区域显示错误提示 + 重试按钮 |
| 发送空消息 | 输入框不响应，无请求发出 |

## 9. 依赖

项目已有依赖：

- `react`, `react-dom`
- `react-router-dom`
- `@tanstack/react-query`
- `jotai`
- `antd`
- `tailwindcss`
- `axios`（通过 `request.ts`）

需新增依赖：

- `react-markdown`
- `remark-gfm`
- `react-syntax-highlighter`

## 10. 测试策略

- **单元测试**：`useAgentChat`、`useConversations` 的状态转换逻辑。
- **组件测试**：`InputArea` 发送、文件预览删除；`MessageBubble` Markdown 渲染。
- **集成测试**：新建会话 → 发送消息 → 接收 SSE → 消息列表更新。
- **视觉回归**：通过视觉 companion 关键布局截图对比。

## 11. 边界与限制

- 状态仅存内存，刷新后从历史接口恢复；若后端接口不可用，会话列表为空。
- 单文件最大 5MB，每次消息最多 5 个文件。
- 文件上传为通用接口，Agent 页面仅消费上传结果 URL。
- SSE 错误不重试，需用户手动重发消息。

## 12. 后续可扩展

- 消息点赞/点踩反馈。
- 工具调用过程可视化。
- 多轮会话上下文管理优化。
- 消息搜索与导出。
