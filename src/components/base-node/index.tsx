import type { NodeProps, Node } from "@xyflow/react";
import type { CSSProperties, ReactNode } from "react";
import { EditorLabel } from "../editorLabel";

export type BaseNodeData = {
  desc: string;
  label: string;
  type: "image" | "video";
  selected?: boolean;
};

export type BaseNodeProps = NodeProps<Node<BaseNodeData>> & {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
  runnable?: boolean;
  label?: string;
};

export const BaseNode = ({
  children,
  className,
  style,
  label,
}: BaseNodeProps) => {
  return (
    <div className={className} style={style}>
      {label && <EditorLabel label={label} />}
      <div className="">{children}</div>
    </div>
  );
};
