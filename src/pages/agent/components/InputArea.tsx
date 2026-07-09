import { useRef, useState } from "react";
import { PaperClipOutlined, SendOutlined, LoadingOutlined } from "@ant-design/icons";
import type { UploadingFile } from "../stores/agentStore";

interface InputAreaProps {
  onSend: (text: string, files: UploadingFile[]) => void;
  isStreaming: boolean;
  onStop: () => void;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const MAX_FILES = 5;

export const InputArea = ({ onSend, isStreaming, onStop }: InputAreaProps) => {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<UploadingFile[]>([]);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setText(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
  };

  const handleFiles = (selected: FileList | null) => {
    if (!selected) return;
    const newFiles: UploadingFile[] = [];
    for (const file of Array.from(selected)) {
      if (file.size > MAX_FILE_SIZE) continue;
      if (files.length + newFiles.length >= MAX_FILES) break;
      newFiles.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        status: "pending",
      });
    }
    setFiles((prev) => [...prev, ...newFiles]);
  };

  const removeFile = (id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleSend = () => {
    if (isStreaming) {
      onStop();
      return;
    }
    const trimmed = text.trim();
    if (!trimmed && files.length === 0) return;
    onSend(trimmed, files);
    setText("");
    setFiles([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  return (
    <div className="px-4 py-4 bg-[#0b0f19]">
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2">
          {files.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-1 px-2 py-1 rounded bg-[#1f2937] text-xs text-gray-300"
            >
              <span className="max-w-[120px] truncate">{f.file.name}</span>
              <button
                onClick={() => removeFile(f.id)}
                className="text-gray-500 hover:text-white"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="relative flex items-end gap-2 bg-[#1f2937] border border-[#374151] rounded-2xl px-3 py-2">
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="p-2 text-gray-400 hover:text-white transition-colors"
        >
          <PaperClipOutlined className="text-lg" />
        </button>

        <textarea
          ref={textareaRef}
          value={text}
          onChange={handleTextChange}
          onKeyDown={handleKeyDown}
          placeholder="有问题尽管问我…"
          rows={1}
          className="flex-1 bg-transparent text-gray-100 placeholder-gray-500 resize-none outline-none py-2 max-h-[120px] text-[15px]"
        />

        <button
          onClick={handleSend}
          className="w-8 h-8 rounded-full bg-blue-600 hover:bg-blue-500 text-white flex items-center justify-center transition-colors"
        >
          {isStreaming ? (
            <LoadingOutlined className="text-sm" />
          ) : (
            <SendOutlined className="text-sm" />
          )}
        </button>
      </div>
      <div className="text-center text-xs text-gray-600 mt-2">
        Agent 生成的内容仅供参考
      </div>
    </div>
  );
};
