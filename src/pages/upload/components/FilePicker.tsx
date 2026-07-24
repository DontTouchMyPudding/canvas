import { useRef } from "react";
import { Button } from "antd";
import { UploadOutlined } from "@ant-design/icons";

interface FilePickerProps {
  onFileSelect: (file: File) => void;
}

export const FilePicker = ({ onFileSelect }: FilePickerProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelect(file);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        className="hidden"
        onChange={handleChange}
      />
      <Button
        icon={<UploadOutlined />}
        onClick={() => inputRef.current?.click()}
      >
        选择文件
      </Button>
    </>
  );
};
