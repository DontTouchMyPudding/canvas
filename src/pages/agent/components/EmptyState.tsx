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
