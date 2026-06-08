import {
  applyEdgeChanges,
  applyNodeChanges,
  type EdgeChange,
  type NodeChange,
  type Node,
  type Edge,
} from "@xyflow/react";
import { useCallback, useState } from "react";

export const useWorkflowActions = (options: {
  nodes?: Node[];
  edges?: Edge[];
}) => {
  const [nodes, setNodes] = useState(options?.nodes ?? []);
  const [edges, setEdges] = useState(options?.edges ?? []);

  const onNodesChange = useCallback((changes: NodeChange<Node>[]) => {
    setNodes((nodesSnapshot) => applyNodeChanges(changes, nodesSnapshot));
  }, []);

  const onEdgesChange = useCallback((changes: EdgeChange<Edge>[]) => {
    setEdges((nodesSnapshot) => applyEdgeChanges(changes, nodesSnapshot));
  }, []);

  return { nodes, edges, onNodesChange, onEdgesChange };
};
