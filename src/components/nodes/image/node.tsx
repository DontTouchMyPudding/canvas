import { BaseNode, type BaseNodeData } from "@/components/base-node";
import type { FlowNode } from "@/types/workflow";
import type { NodeProps } from "@xyflow/react";

export type ImageNodeData = BaseNodeData;

export type FlowImageNode = FlowNode<ImageNodeData, "image">;

export const ImageNode = (props: NodeProps<FlowImageNode>) => {
  return (
    <BaseNode label="images" {...props}>
      <div className="w-[356px] h-[200px] bg-(--node-bg) rounded-[8px]">
        这里是一个图片节点
      </div>
    </BaseNode>
  );
};
