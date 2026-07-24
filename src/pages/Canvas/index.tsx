import { useQuery } from "@tanstack/react-query";
import type { Edge, Node } from "@xyflow/react";
import { nodeTypes } from "@/components/nodes";
import { getCanvasDetail } from "@/api/canvas";
import { useWorkflowActions } from "@/hooks/useWorkflowActions";
import { Background, Controls, MiniMap, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

interface CanvasRendererProps {
  nodes: Node[];
  edges: Edge[];
}

export const CanvasRenderer = ({ nodes, edges }: CanvasRendererProps) => {
  const {
    nodes: wnodes,
    edges: wedges,
    onEdgesChange,
    onNodesChange,
  } = useWorkflowActions({
    nodes,
    edges,
  });

  return (
    <ReactFlow
      nodes={wnodes}
      edges={wedges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
    >
      <MiniMap bgColor="var(--bg)" />
      <Controls />
      <Background />
    </ReactFlow>
  );
};

export const Canvas = () => {
  const { data: canvasData, isLoading } = useQuery({
    queryKey: ["canvas", "detail"],
    queryFn: getCanvasDetail,
    select: (res) => res.data,
  });

  if (isLoading) {
    return (
      <div className="w-full h-full flex items-center justify-center text-(--text-secondary)">
        加载画布中...
      </div>
    );
  }

  return (
    <div className="w-full h-full">
      <CanvasRenderer
        nodes={canvasData?.nodes ?? []}
        edges={canvasData?.edges ?? []}
      />
    </div>
  );
};
