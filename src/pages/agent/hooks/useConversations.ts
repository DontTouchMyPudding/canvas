import { atom, useAtom } from "jotai";
import { useCallback, useEffect, useRef } from "react";
import {
  conversationsAtom,
  currentConversationIdAtom,
} from "../stores/agentStore";
import {
  createConversation,
  deleteConversation,
  fetchConversations,
} from "../api/agent";

const isLoadingAtom = atom(false);
const errorAtom = atom<Error | null>(null);

export const useConversations = () => {
  const [conversations, setConversations] = useAtom(conversationsAtom);
  const [currentId, setCurrentId] = useAtom(currentConversationIdAtom);
  const [isLoading, setIsLoading] = useAtom(isLoadingAtom);
  const [error, setError] = useAtom(errorAtom);
  const loadedRef = useRef(false);

  const load = useCallback(async () => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchConversations();
      setConversations(res.data);
      if (res.data.length > 0 && !currentId) {
        setCurrentId(res.data[0].id);
      }
    } catch (err) {
      setError(err as Error);
    } finally {
      setIsLoading(false);
    }
  }, [setConversations, setCurrentId, setIsLoading, setError, currentId]);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(
    async (title?: string) => {
      const res = await createConversation(title);
      const conversation = res.data;
      setConversations((prev) => [conversation, ...prev]);
      setCurrentId(conversation.id);
      return conversation;
    },
    [setConversations, setCurrentId],
  );

  const select = useCallback(
    (id: string) => {
      setCurrentId(id);
    },
    [setCurrentId],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (currentId === id) {
        setCurrentId(null);
      }
    },
    [setConversations, setCurrentId, currentId],
  );

  return {
    conversations,
    currentId,
    create,
    select,
    remove,
    isLoading,
    error,
    reload: load,
  };
};
