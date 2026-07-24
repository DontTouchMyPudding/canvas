import type { Node } from "@xyflow/react";


export type FlowNode<
  D extends Record<string, unknown> = Record<string, any>,
  T extends string | undefined = string | undefined,
> = Node<D, T>;
