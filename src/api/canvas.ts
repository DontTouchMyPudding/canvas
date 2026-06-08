import { get } from "@/request/request";

export const getCanvasDetail = () => {
  return get("/canvas");
};
