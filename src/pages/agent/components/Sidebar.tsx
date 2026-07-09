import { useState } from "react";
import { useNavigate } from "react-router-dom";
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
  currentId: string | null;
  onToggle: () => void;
}

export const Sidebar = ({ collapsed, currentId, onToggle }: SidebarProps) => {
  const navigate = useNavigate();
  const { conversations, remove, isLoading } = useConversations();
  const [editingId, setEditingId] = useState<string | null>(null);

  const handleNew = () => {
    navigate("/agent");
  };

  const handleSelect = (id: string) => {
    navigate(`/agent/${id}`);
  };

  const handleDelete = (id: string) => {
    Modal.confirm({
      title: "删除会话",
      content: "确定要删除这个会话吗？删除后无法恢复。",
      okText: "删除",
      okType: "danger",
      cancelText: "取消",
      onOk: async () => {
        await remove(id);
        if (currentId === id) {
          navigate("/agent");
        }
      },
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
          onClick={handleNew}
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
          onClick={handleNew}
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
              onClick={() => handleSelect(conversation.id)}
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
