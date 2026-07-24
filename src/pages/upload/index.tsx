import { useState } from "react";
import { Card, Typography } from "antd";
import { FilePicker } from "./components/FilePicker";
import { UploadProgress } from "./components/UploadProgress";
import { useChunkedUpload } from "./hooks/useChunkedUpload";

const { Title } = Typography;

export const UploadPage = () => {
  const [file, setFile] = useState<File | null>(null);
  const { state, start, pause, resume, retryChunk } = useChunkedUpload(file);

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Title level={3}>大文件上传</Title>
      <Card className="mb-4">
        <div className="flex items-center gap-4">
          <FilePicker onFileSelect={setFile} />
          {file && <span className="text-gray-600">{file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)</span>}
        </div>
      </Card>
      {file && (
        <Card>
          <UploadProgress
            state={state}
            onStart={start}
            onPause={pause}
            onResume={resume}
            onRetryChunk={retryChunk}
          />
        </Card>
      )}
    </div>
  );
};
