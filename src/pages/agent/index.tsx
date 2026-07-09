import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AgentLayout } from "./layout";
import { Sidebar } from "./components/Sidebar";
import { ChatWindow } from "./components/ChatWindow";

export const AgentPage = () => {
  const [collapsed, setCollapsed] = useState(false);
  const { conversationId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();

  const handleConversationReady = (id: string) => {
    navigate(`/agent/${id}`, { replace: true });
  };

  return (
    <AgentLayout
      sidebar={
        <Sidebar
          collapsed={collapsed}
          currentId={conversationId ?? null}
          onToggle={() => setCollapsed((prev) => !prev)}
        />
      }
    >
      <ChatWindow
        conversationId={conversationId ?? null}
        onConversationReady={handleConversationReady}
      />
    </AgentLayout>
  );
};
