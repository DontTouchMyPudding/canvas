import type { NodeProps } from "@xyflow/react";
import { BaseNode } from "../base-node";

export const ImageNode = (props: NodeProps) => {
  console.log(props);
  const { data, selected } = props;

  return (
    <BaseNode label={data.label as string} selected={selected}>
      <div className="w-[356px] h-[200px] bg-(--node-bg) rounded-[8px]">
        这里是一个图片节点
      </div>
    </BaseNode>
  );
};
