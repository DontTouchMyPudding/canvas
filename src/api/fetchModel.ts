import RobustSSEClient from "@/request/RobustSSEClient";

interface MessageBase {
  role: "user" | "system" | "assistant";
  content: string;
}

export const fetchModelBySSE = (
  messages: Array<MessageBase>,
  onMessage: (data: Record<string, unknown>) => void
) => {
  return new RobustSSEClient({
    url: "/deep-seek/chat/completions",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer ",
    },
    body: JSON.stringify({
      model: "deepseek-v4-pro",
      messages,
      think: { type: "enabled" },
      reasoning_effort: "high",
      stream: true,
    }),
    onMessage: (line: Record<string, string>) => {
      onMessage?.(line);
    },
  });
};
