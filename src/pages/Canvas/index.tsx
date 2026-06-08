import { nodeTypes } from "@/components/nodes";
import { useWorkflowActions } from "@/hooks/useWorkflowActions";
import { Background, Controls, MiniMap, ReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";

const initialNodes = [
  {
    id: "n1",
    type: "image",
    position: { x: 0, y: 0 },
    data: { label: "Node 1" },
  },
  {
    id: "n2",
    type: "image",
    position: { x: 500, y: 100 },
    data: { label: "Node 2" },
  },
];
const initialEdges = [{ id: "n1-n2", source: "n1", target: "n2" }];

export const Canvas = () => {
  const { nodes, edges, onEdgesChange, onNodesChange } = useWorkflowActions({
    nodes: initialNodes,
    edges: initialEdges,
  });

  return (
    <div className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
      >
        <MiniMap bgColor="var(--bg)" />
        <Controls />
        <Background />
      </ReactFlow>
    </div>
  );
};
