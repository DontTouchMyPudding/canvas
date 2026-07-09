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
