import { bus } from "@/shared/eventsBus";
import axios, { type AxiosRequestConfig, type AxiosResponse } from "axios";

export interface JsonResponse<T> {
  code: number;
  data: T;
  msg: string;
}

const dig = <T>(response: AxiosResponse<JsonResponse<T>>): JsonResponse<T> => {
  return response.data;
};

const instance = axios.create({
  baseURL: "/api",
  timeout: 10000,
});

instance.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  config.headers.set("Authorization", `Bearer ${token ?? "tourist"}`);
  return config;
});

instance.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    const status = error.response?.status;
    if (status === 401) {
      bus.emit("http:error", { msg: "用户凭证过期" });
      localStorage.removeItem("token");
    } else if (status && status >= 500) {
      bus.emit("http:error", { msg: "服务器开小差了~" });
    }
    return Promise.reject(error);
  },
);

export const get = <T = unknown>(
  url: string,
  options?: AxiosRequestConfig,
): Promise<JsonResponse<T>> =>
  instance.get<JsonResponse<T>>(url, options).then(dig);

export const post = <T = unknown, K = unknown>(
  url: string,
  body?: K,
  options?: AxiosRequestConfig,
): Promise<JsonResponse<T>> =>
  instance.post<JsonResponse<T>>(url, body, options).then(dig);

export const put = <T = unknown, K = unknown>(
  url: string,
  body?: K,
  options?: AxiosRequestConfig,
): Promise<JsonResponse<T>> =>
  instance.put<JsonResponse<T>>(url, body, options).then(dig);

export const remove = <T = unknown>(
  url: string,
  options?: AxiosRequestConfig,
): Promise<JsonResponse<T>> =>
  instance.delete<JsonResponse<T>>(url, options).then(dig);

export const putForm = <T = unknown, K = unknown>(
  url: string,
  body?: K,
  options?: AxiosRequestConfig,
): Promise<JsonResponse<T>> =>
  instance.putForm<JsonResponse<T>>(url, body, options).then(dig);
