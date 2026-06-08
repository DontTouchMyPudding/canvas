import { useEffect, useRef, useState } from "react";

interface EditorLabelProps {
  label: React.ReactNode;
}

export const EditorLabel = ({ label }: EditorLabelProps) => {
  const [name, setName] = useState(label);
  const [isEditor, setIsEditor] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // 进入编辑态后 focus 并全选内容
  useEffect(() => {
    if (!isEditor) return;
    const el = ref.current;
    if (!el) return;

    el.focus();

    // 全选节点内的全部文本
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(el);
    selection.removeAllRanges();
    selection.addRange(range);
  }, [isEditor]);

  return (
    <span
      ref={ref}
      className="text-(--node-text) text-[12px] inline-block min-h-[22px]"
      contentEditable={isEditor}
      suppressContentEditableWarning={isEditor}
      onClick={() => {
        setIsEditor(true);
      }}
      onBlur={() => {
        const value = ref.current?.textContent ?? "";
        setName(value);
        if (!value) setName(label);
        setIsEditor(false);
      }}
    >
      {name}
    </span>
  );
};
