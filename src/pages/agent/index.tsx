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
