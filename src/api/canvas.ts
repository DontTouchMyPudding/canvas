import type { Edge, Node } from "@xyflow/react";
import type { JsonResponse } from "@/request/request";

export interface CanvasData {
  nodes: Node[];
  edges: Edge[];
}

const MOCK_DELAY_MS = 800;

const mockCanvasData: CanvasData = {
  nodes: [
    {
      id: "n1",
      type: "image",
      position: { x: 0, y: 0 },
      data: { label: "Node 1" },
    },
    {
      id: "n2",
      type: "image",
      position: { x: 500, y: 100 },
      data: { label: "Node 2" },
    },
  ],
  edges: [
    {
      id: "n1-n2",
      source: "n1",
      target: "n2",
      type: "smoothstep",
      label: "connects with",
    },
  ],
};

export const getCanvasDetail = (): Promise<JsonResponse<CanvasData>> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve({
        code: 0,
        data: mockCanvasData,
        msg: "ok",
      });
    }, MOCK_DELAY_MS);
  });
};
