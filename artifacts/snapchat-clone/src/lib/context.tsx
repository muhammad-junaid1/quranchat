import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { api, ApiConversation, ApiMessage, ApiUser } from "./api";
import { snapWS } from "./ws";

const SESSION_KEY = "snap_session";

interface Session {
  userId: string;
  name: string;
  username: string;
  colorTheme: string;
}

interface TypingState {
  [convId: string]: { userId: string; userName: string; expiresAt: number }[];
}

// Optimistic message: same as ApiMessage but with optional local fields
export interface OptimisticMessage extends ApiMessage {
  _localStatus?: "sending" | "failed";
  _localId?: string;
}

interface AppContextValue {
  session: Session | null;
  currentUser: ApiUser | null;
  conversations: ApiConversation[];
  messages: Record<string, OptimisticMessage[]>;
  typing: TypingState;
  onlineUsers: Set<string>;

  login(name: string, username: string, colorTheme: string): Promise<void>;
  logout(): void;
  updateProfile(data: { name?: string; colorTheme?: string }): Promise<void>;

  loadConversations(): Promise<void>;
  loadMessages(conversationId: string): Promise<void>;
  sendMessage(conversationId: string, type: string, content: string, duration?: number, parentMessageId?: string): Promise<void>;
  retrySend(conversationId: string, localId: string): Promise<void>;
  createConversation(participantIds: string[], isGroup?: boolean, name?: string): Promise<ApiConversation>;

  startTyping(conversationId: string): void;
  stopTyping(conversationId: string): void;

  isLoading: boolean;
  error: string | null;
}

const AppContext = createContext<AppContextValue | null>(null);

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return null;
}

function saveSession(s: Session | null) {
  if (s) localStorage.setItem(SESSION_KEY, JSON.stringify(s));
  else localStorage.removeItem(SESSION_KEY);
}

// Store pending messages for retry
const pendingMessages = new Map<
  string,
  { conversationId: string; type: string; content: string; duration?: number; parentMessageId?: string }
>();

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [currentUser, setCurrentUser] = useState<ApiUser | null>(null);
  const [conversations, setConversations] = useState<ApiConversation[]>([]);
  const [messages, setMessages] = useState<Record<string, OptimisticMessage[]>>({});
  const [typing, setTyping] = useState<TypingState>({});
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const typingTimeouts = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const heartbeatInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadConversations = useCallback(async () => {
    if (!session) return;
    try {
      const convs = await api.conversations.list(session.userId);
      setConversations(convs);
    } catch (e: unknown) {
      const err = e as Error;
      setError(err.message);
    }
  }, [session]);

  const loadMessages = useCallback(async (conversationId: string) => {
    if (!session) return;
    try {
      const msgs = await api.messages.list(conversationId);
      // Merge with any existing optimistic messages
      setMessages((prev) => {
        const existing = prev[conversationId] || [];
        const localPending = existing.filter((m) => m._localStatus === "sending" || m._localStatus === "failed");
        // Remove local messages whose content matches a real one (dedup)
        const realIds = new Set(msgs.map((m) => m.id));
        const stillPending = localPending.filter((m) => !realIds.has(m.id));
        return { ...prev, [conversationId]: [...msgs, ...stillPending] };
      });
      api.messages.markOpened(conversationId, session.userId).catch(() => {});
    } catch {
      // ignore
    }
  }, [session]);

  // WebSocket setup
  useEffect(() => {
    if (!session) return;
    snapWS.connect(session.userId);

    const unsubs = [
      snapWS.on("message:new", (data) => {
        const msg = data.message as ApiMessage;
        const convId = data.conversationId as string;
        setMessages((prev) => {
          const existing = prev[convId] || [];
          // Don't duplicate
          if (existing.find((m) => m.id === msg.id)) return prev;
          return { ...prev, [convId]: [...existing, msg] };
        });
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? { ...c, lastMessage: msg, lastActivity: new Date().toISOString() }
              : c
          )
        );
      }),

      snapWS.on("typing:start", (data) => {
        const convId = data.conversationId as string;
        const userId = data.userId as string;
        const userName = data.userName as string;
        const expiresAt = Date.now() + 5000;
        setTyping((prev) => {
          const existing = (prev[convId] || []).filter((t) => t.userId !== userId);
          return { ...prev, [convId]: [...existing, { userId, userName, expiresAt }] };
        });
        if (typingTimeouts.current[`${convId}:${userId}`]) {
          clearTimeout(typingTimeouts.current[`${convId}:${userId}`]);
        }
        typingTimeouts.current[`${convId}:${userId}`] = setTimeout(() => {
          setTyping((prev) => ({
            ...prev,
            [convId]: (prev[convId] || []).filter((t) => t.userId !== userId),
          }));
        }, 5000);
      }),

      snapWS.on("typing:stop", (data) => {
        const convId = data.conversationId as string;
        const userId = data.userId as string;
        setTyping((prev) => ({
          ...prev,
          [convId]: (prev[convId] || []).filter((t) => t.userId !== userId),
        }));
      }),

      snapWS.on("user:online", (data) => {
        setOnlineUsers((prev) => new Set([...prev, data.userId as string]));
      }),

      snapWS.on("user:offline", (data) => {
        setOnlineUsers((prev) => {
          const next = new Set(prev);
          next.delete(data.userId as string);
          return next;
        });
      }),

      snapWS.on("reaction:update", (data) => {
        const { messageId, conversationId, reactions } = data as { messageId: string; conversationId: string; reactions: ApiMessage["reactions"] };
        setMessages((prev) => {
          const msgs = prev[conversationId as string];
          if (!msgs) return prev;
          return {
            ...prev,
            [conversationId as string]: msgs.map((m) =>
              m.id === messageId ? { ...m, reactions: reactions as ApiMessage["reactions"] } : m
            ),
          };
        });
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
      snapWS.disconnect();
    };
  }, [session?.userId]);

  useEffect(() => {
    if (!session) return;
    api.users.get(session.userId).then(setCurrentUser).catch(() => {});
    loadConversations();
  }, [session?.userId]);

  useEffect(() => {
    if (!session) return;
    heartbeatInterval.current = setInterval(() => {
      api.users.heartbeat(session.userId).catch(() => {});
    }, 30000);
    return () => {
      if (heartbeatInterval.current) clearInterval(heartbeatInterval.current);
    };
  }, [session?.userId]);

  async function login(name: string, username: string, colorTheme: string) {
    setIsLoading(true);
    setError(null);
    try {
      const user = await api.users.register(name, username, colorTheme);
      const s: Session = { userId: user.id, name: user.name, username: user.username, colorTheme: user.colorTheme };
      saveSession(s);
      setSession(s);
      setCurrentUser(user);
    } catch (e: unknown) {
      const err = e as Error;
      setError(err.message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }

  function logout() {
    snapWS.disconnect();
    saveSession(null);
    setSession(null);
    setCurrentUser(null);
    setConversations([]);
    setMessages({});
  }

  async function updateProfile(data: { name?: string; colorTheme?: string }) {
    if (!session || !currentUser) return;
    const updated = await api.users.update(session.userId, data);
    setCurrentUser(updated);
    const newSession: Session = {
      ...session,
      name: data.name ?? session.name,
      colorTheme: data.colorTheme ?? session.colorTheme,
    };
    saveSession(newSession);
    setSession(newSession);
  }

  // Optimistic send — adds message locally first
  async function sendMessage(conversationId: string, type: string, content: string, duration?: number, parentMessageId?: string) {
    if (!session || !currentUser) return;

    const localId = `local-${Date.now()}-${Math.random()}`;
    const now = new Date().toISOString();

    const optimistic: OptimisticMessage = {
      id: localId,
      conversationId,
      senderId: session.userId,
      type,
      content,
      audioDuration: duration ?? null,
      status: "delivered",
      parentMessageId: parentMessageId ?? null,
      createdAt: now,
      sender: currentUser,
      _localStatus: "sending",
      _localId: localId,
    };

    // Store for potential retry
    pendingMessages.set(localId, { conversationId, type, content, duration, parentMessageId });

    // Add to state immediately
    setMessages((prev) => ({
      ...prev,
      [conversationId]: [...(prev[conversationId] || []), optimistic],
    }));

    // Update conversation preview
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? { ...c, lastMessage: optimistic as ApiMessage, lastActivity: now }
          : c
      )
    );

    try {
      const real = await api.messages.send(conversationId, session.userId, type, content, duration, parentMessageId);
      // Replace optimistic with real
      setMessages((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] || []).map((m) =>
          m._localId === localId ? { ...real } : m
        ),
      }));
      pendingMessages.delete(localId);
    } catch {
      // Mark as failed
      setMessages((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] || []).map((m) =>
          m._localId === localId ? { ...m, _localStatus: "failed" } : m
        ),
      }));
    }
  }

  async function retrySend(conversationId: string, localId: string) {
    const pending = pendingMessages.get(localId);
    if (!pending || !session) return;

    // Set back to sending
    setMessages((prev) => ({
      ...prev,
      [conversationId]: (prev[conversationId] || []).map((m) =>
        m._localId === localId ? { ...m, _localStatus: "sending" } : m
      ),
    }));

    try {
      const real = await api.messages.send(
        pending.conversationId,
        session.userId,
        pending.type,
        pending.content,
        pending.duration,
        pending.parentMessageId
      );
      setMessages((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] || []).map((m) =>
          m._localId === localId ? { ...real } : m
        ),
      }));
      pendingMessages.delete(localId);
    } catch {
      setMessages((prev) => ({
        ...prev,
        [conversationId]: (prev[conversationId] || []).map((m) =>
          m._localId === localId ? { ...m, _localStatus: "failed" } : m
        ),
      }));
    }
  }

  async function createConversation(participantIds: string[], isGroup?: boolean, name?: string): Promise<ApiConversation> {
    if (!session) throw new Error("Not logged in");
    const conv = await api.conversations.create(session.userId, participantIds, isGroup, name);
    setConversations((prev) => {
      if (prev.find((c) => c.id === conv.id)) return prev;
      return [conv, ...prev];
    });
    return conv;
  }

  const typingTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  function startTyping(conversationId: string) {
    if (!session || !currentUser) return;
    snapWS.send({ type: "typing:start", conversationId, userName: currentUser.name });
    if (typingTimers.current[conversationId]) clearTimeout(typingTimers.current[conversationId]);
    typingTimers.current[conversationId] = setTimeout(() => stopTyping(conversationId), 4000);
  }

  function stopTyping(conversationId: string) {
    if (!session) return;
    if (typingTimers.current[conversationId]) {
      clearTimeout(typingTimers.current[conversationId]);
      delete typingTimers.current[conversationId];
    }
    snapWS.send({ type: "typing:stop", conversationId });
  }

  return (
    <AppContext.Provider
      value={{
        session,
        currentUser,
        conversations,
        messages,
        typing,
        onlineUsers,
        login,
        logout,
        updateProfile,
        loadConversations,
        loadMessages,
        sendMessage,
        retrySend,
        createConversation,
        startTyping,
        stopTyping,
        isLoading,
        error,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be within AppProvider");
  return ctx;
}
