import { useAtom } from "jotai";
import { useCallback, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { conversationsAtom } from "../stores/agentStore";
import {
  createConversation,
  deleteConversation,
  fetchConversations,
} from "../api/agent";

import type { Conversation } from "../types/agent";

interface ApiResponse<T> {
  code: number;
  data: T;
  msg: string;
}

export const CONVERSATIONS_QUERY_KEY = ["agent", "conversations"];

export const useConversations = () => {
  const queryClient = useQueryClient();
  const [conversations, setConversations] = useAtom(conversationsAtom);

  const {
    data: conversationsData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: CONVERSATIONS_QUERY_KEY,
    queryFn: fetchConversations,
    select: (res) => res.data,
  });

  useEffect(() => {
    setConversations(conversationsData ?? []);
  }, [conversationsData, setConversations]);

  const createMutation = useMutation({
    mutationFn: createConversation,
    onSuccess: (res) => {
      queryClient.setQueryData(
        CONVERSATIONS_QUERY_KEY,
        (old: ApiResponse<Conversation[]> | undefined) => {
          if (!old) return { code: 0, data: [res.data], msg: "ok" };
          return { ...old, data: [res.data, ...old.data] };
        },
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteConversation,
    onSuccess: (_, id) => {
      queryClient.setQueryData(
        CONVERSATIONS_QUERY_KEY,
        (old: ApiResponse<Conversation[]> | undefined) => {
          if (!old) return old;
          return { ...old, data: old.data.filter((c) => c.id !== id) };
        },
      );
    },
  });

  const create = useCallback(
    (title?: string) => createMutation.mutateAsync(title),
    [createMutation],
  );

  const remove = useCallback(
    (id: string) => deleteMutation.mutateAsync(id),
    [deleteMutation],
  );

  return {
    conversations,
    create,
    remove,
    isLoading,
    error: error as Error | null,
    reload: refetch,
  };
};
