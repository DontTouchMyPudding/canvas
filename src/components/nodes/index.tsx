import type { NodeProps, Node } from "@xyflow/react";
import { camelCase, upperFirst } from "lodash-es";
import type React from "react";
const modules = import.meta.glob<Record<string, NodeProps<Node>>>(
  "./*/node.tsx",
  { eager: true },
);

export const _nodeTypes = Object.entries(modules)
  .map(([key, value]) => {
    console.log(key, value);
    const name = key.split("/")[1];
    const moduleName = upperFirst(camelCase(`${name}-node`));
    if (!moduleName) return null;
    return [name, value?.[moduleName]];
  })
  .filter(Boolean) as [string, React.FC<NodeProps<Node>>][];

export const nodeTypes = Object.fromEntries(_nodeTypes);
