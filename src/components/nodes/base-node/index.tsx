import { EditorLabel } from "@/components/editorLabel";
import type React from "react";
import type { PropsWithChildren } from "react";

interface BaseNodeProps {
  label?: React.ReactNode;
  selected?: boolean;
}

export const BaseNode = (props: PropsWithChildren<BaseNodeProps>) => {
  const { label, children } = props;

  return (
    <div>
      {label && <EditorLabel label={label} />}
      <div className="">{children}</div>
    </div>
  );
};
