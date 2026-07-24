# 节点生成对话框面板设计

## 背景与目标

`src/components/nodes/index.tsx` 目前只有一个 `image` 节点。后续会扩展出 `video`、`audio`、`text` 等节点。希望给所有节点外包一层“对话框节点”：选中节点后，在节点下方展开一个输入面板，用户可以在面板里输入 prompt、选择生成模式/模型、引用上游节点，从而与模型沟通生成图片、视频等内容。

本次后端接口尚未实现，先用假数据跑通交互效果。

## 用户决策摘要

| 问题 | 决策 |
|------|------|
| 面板入口 | 仅当前选中节点下方显示一个输入面板 |
| 节点类型与生成模式 | 节点内部可切换生成模式（图片/视频/音频/文本） |
| 引用其他节点 | 按工作流 edge 依赖，自动收集上游节点作为上下文 |
| 后端接口 | 接口未实现，先用假数据 |
| 架构方案 | 方案 A：`withGenerationPanel` HOC 包装每个节点 |

## 架构设计

1. 新增 `withGenerationPanel(WrappedNode)` HOC，接收任意节点组件并返回 React Flow 节点组件。
2. 在 `src/components/nodes/index.tsx` 中统一包装现有/未来节点：
   ```ts
   export const nodeTypes = {
     image: withGenerationPanel(ImageNode),
     video: withGenerationPanel(VideoNode),
     // audio / text ...
   };
   ```
3. 选中节点时，HOC 在 `BaseNode` 下方渲染 `GenerationPanel`；未选中时保持原节点外观。
4. HOC 通过 React Flow 的 `useReactFlow()` 读取当前 `edges` 与 `nodes`，自动把 `incoming edges` 关联的上游节点作为可引用上下文。
5. 为了让节点内部能更新自身数据，将 `src/hooks/useWorkflowActions.ts` 从 `useState` 方案改为 `@xyflow/react` 的 `useNodesState` / `useEdgesState`，使 `useReactFlow().setNodes` 生效。

## 数据模型

所有被包装的节点统一扩展以下 data 字段：

```ts
export type GenerationMode = "image" | "video" | "audio" | "text";
export type GenerationStatus = "idle" | "generating" | "done" | "error";

export interface GenerationNodeData {
  label: string;
  mode?: GenerationMode;
  prompt?: string;
  model?: string;
  assetUrl?: string;
  status?: GenerationStatus;
  error?: string;
  params?: Record<string, unknown>;
}
```

## 组件拆分

| 组件/文件 | 职责 |
|-----------|------|
| `src/components/nodes/withGenerationPanel.tsx` | HOC：监听 `selected`、计算上游节点、渲染面板 |
| `src/components/nodes/generation-panel/index.tsx` | 面板外壳，管理 prompt / mode / model 表单状态 |
| `src/components/nodes/generation-panel/ModeSelect.tsx` | 图片/视频/音频/文本生成模式切换 |
| `src/components/nodes/generation-panel/ModelSelect.tsx` | 模型选择，先用假模型列表 |
| `src/components/nodes/generation-panel/PromptInput.tsx` | 多行 prompt 输入框 |
| `src/components/nodes/generation-panel/ReferenceList.tsx` | 列出上游节点，可勾选是否纳入上下文 |
| `src/components/nodes/generation-panel/GenerateButton.tsx` | 生成按钮与 loading 状态 |
| `src/components/nodes/hooks/useNodeGeneration.ts` | 封装“构造上下文 → 调接口 → 更新节点 data”流程 |
| `src/components/nodes/api/generation.ts` | 假数据接口 `generateAsset(payload)` |
| `src/components/nodes/types/generation.ts` | 生成相关类型定义 |

## 数据流

1. 用户选中节点 → React Flow 把 `selected=true` 传给 HOC → 渲染 `GenerationPanel`。
2. `withGenerationPanel` 通过 `useReactFlow()` 拿到当前 edges/nodes，计算出上游节点列表传给面板。
3. 用户输入 prompt、选择 mode/model、确认引用节点，点击生成。
4. `useNodeGeneration.generate` 先把节点 `data.status` 设为 `generating`。
5. 调用 `api/generation.ts` 的 mock 接口，延迟 1.5s 后返回 mock URL。
6. 成功：更新节点 `data.assetUrl` 与 `status='done'`；失败：更新 `status='error'` 与 `error` 文案。
7. 内部节点（`ImageNode`、`VideoNode`…）根据 `data.assetUrl` 与 `data.status` 重新渲染结果或占位。

## 错误处理

- prompt 为空时禁用生成按钮并给出提示。
- mock 接口可随机失败，用于验证错误/重试 UI。
- 捕获异常后把错误信息写回节点 data，面板展示重试按钮。

## 测试计划

- `withGenerationPanel.test.tsx`：验证仅选中时渲染面板、能正确传递上游节点。
- `GenerationPanel.test.tsx`：验证表单校验、点击生成后调用 mock API。
- `useNodeGeneration.test.tsx`：验证生成成功/失败时 `setNodes` 被正确调用。
- 更新 `useWorkflowActions` 相关测试（如有）。

## 后续可扩展点

- 后端真实接口替换 `api/generation.ts` 即可，面板与 HOC 不需要改动。
- `params` 字段可扩展为具体参数（如分辨率、生成数量）。
- 支持流式返回时，可把 `assetUrl` 更新改为渐进式写入。
