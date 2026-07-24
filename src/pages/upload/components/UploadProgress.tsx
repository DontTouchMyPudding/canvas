import { Button, Progress, Tag } from "antd";
import { PauseOutlined, CaretRightOutlined, RedoOutlined } from "@ant-design/icons";
import type { UploadState } from "../types/upload";

interface UploadProgressProps {
  state: UploadState;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onRetryChunk: (index: number) => void;
}

const statusText: Record<UploadState["status"], string> = {
  idle: "待开始",
  running: "上传中",
  paused: "已暂停",
  completed: "已完成",
  error: "上传出错",
};

export const UploadProgress = ({
  state,
  onStart,
  onPause,
  onResume,
  onRetryChunk,
}: UploadProgressProps) => {
  const failedIndexes = state.chunkStatuses
    .map((s, i) => (s === "failed" ? i : -1))
    .filter((i) => i >= 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Tag>{statusText[state.status]}</Tag>
        {state.status === "idle" && (
          <Button icon={<CaretRightOutlined />} onClick={onStart}>开始上传</Button>
        )}
        {state.status === "running" && (
          <Button icon={<PauseOutlined />} onClick={onPause}>暂停</Button>
        )}
        {(state.status === "paused" || state.status === "error") && (
          <Button icon={<CaretRightOutlined />} onClick={onResume}>继续</Button>
        )}
      </div>
      <Progress percent={state.progress} status={state.status === "error" ? "exception" : undefined} />
      {failedIndexes.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <span className="text-sm text-red-500">失败分片：</span>
          {failedIndexes.map((idx) => (
            <Button
              key={idx}
              size="small"
              icon={<RedoOutlined />}
              onClick={() => onRetryChunk(idx)}
            >
              #{idx}
            </Button>
          ))}
        </div>
      )}
      {state.url && (
        <div className="text-sm">
          文件地址：
          <a href={state.url} target="_blank" rel="noreferrer" className="text-blue-500">
            {state.url}
          </a>
        </div>
      )}
    </div>
  );
};
