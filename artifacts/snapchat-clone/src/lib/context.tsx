import React, {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useRef,
} from "react";
import {
  AppState,
  Conversation,
  Message,
  User,
  generateId,
  initializeUserState,
  loadState,
  saveState,
} from "./store";

type Action =
  | { type: "SET_USER"; user: User }
  | { type: "SEND_MESSAGE"; message: Omit<Message, "id" | "timestamp"> }
  | { type: "ADD_USER"; user: User }
  | { type: "CREATE_CONVERSATION"; conversation: Conversation }
  | { type: "MARK_READ"; conversationId: string }
  | { type: "SET_TYPING"; conversationId: string; userIds: string[] }
  | { type: "UPDATE_MESSAGE_STATUS"; messageId: string; conversationId: string; status: Message["status"] }
  | { type: "SET_STREAK"; conversationId: string; streak: number }
  | { type: "LOAD_STATE"; state: AppState };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "LOAD_STATE":
      return action.state;

    case "SET_USER": {
      const existing = state.users.find((u) => u.id === action.user.id);
      const users = existing
        ? state.users.map((u) => (u.id === action.user.id ? action.user : u))
        : [...state.users, action.user];
      const initData = !state.conversations.length
        ? initializeUserState(action.user.id)
        : {};
      return { ...state, ...initData, currentUser: action.user, users };
    }

    case "ADD_USER":
      return {
        ...state,
        users: [...state.users.filter((u) => u.id !== action.user.id), action.user],
      };

    case "SEND_MESSAGE": {
      const msg: Message = {
        ...action.message,
        id: generateId(),
        timestamp: Date.now(),
      };
      const existing = state.messages[msg.conversationId] || [];
      const conversations = state.conversations.map((c) =>
        c.id === msg.conversationId
          ? { ...c, lastMessage: msg, lastActivity: msg.timestamp, unread: false }
          : c
      );
      return {
        ...state,
        conversations,
        messages: {
          ...state.messages,
          [msg.conversationId]: [...existing, msg],
        },
      };
    }

    case "CREATE_CONVERSATION": {
      const already = state.conversations.find(
        (c) =>
          !c.isGroup &&
          c.participantIds.length === action.conversation.participantIds.length &&
          action.conversation.participantIds.every((id) => c.participantIds.includes(id))
      );
      if (already) return state;
      return {
        ...state,
        conversations: [action.conversation, ...state.conversations],
        messages: { ...state.messages, [action.conversation.id]: [] },
      };
    }

    case "MARK_READ":
      return {
        ...state,
        conversations: state.conversations.map((c) =>
          c.id === action.conversationId ? { ...c, unread: false } : c
        ),
      };

    case "SET_TYPING":
      return {
        ...state,
        conversations: state.conversations.map((c) =>
          c.id === action.conversationId
            ? { ...c, typing: action.userIds }
            : c
        ),
      };

    case "UPDATE_MESSAGE_STATUS":
      return {
        ...state,
        messages: {
          ...state.messages,
          [action.conversationId]: (state.messages[action.conversationId] || []).map(
            (m) =>
              m.id === action.messageId ? { ...m, status: action.status } : m
          ),
        },
      };

    case "SET_STREAK":
      return {
        ...state,
        conversations: state.conversations.map((c) =>
          c.id === action.conversationId
            ? { ...c, streak: action.streak, streakEmoji: action.streak > 0 ? "🔥" : undefined }
            : c
        ),
      };

    default:
      return state;
  }
}

interface AppContextValue {
  state: AppState;
  dispatch: React.Dispatch<Action>;
  sendMessage: (
    conversationId: string,
    type: Message["type"],
    content: string,
    duration?: number
  ) => void;
  getUser: (id: string) => User | undefined;
  getConversationName: (conv: Conversation) => string;
  getOtherParticipant: (conv: Conversation) => User | undefined;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, loadState);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveState(state), 500);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current); };
  }, [state]);

  function sendMessage(
    conversationId: string,
    type: Message["type"],
    content: string,
    duration?: number
  ) {
    if (!state.currentUser) return;
    dispatch({
      type: "SEND_MESSAGE",
      message: {
        conversationId,
        senderId: state.currentUser.id,
        type,
        content,
        status: "delivered",
        duration,
        opened: false,
      },
    });

    // Simulate a reply after random delay for non-group chats
    const conv = state.conversations.find((c) => c.id === conversationId);
    if (conv && !conv.isGroup) {
      const otherId = conv.participantIds.find((id) => id !== state.currentUser!.id);
      if (otherId) {
        const delay = 2000 + Math.random() * 5000;
        setTimeout(() => {
          dispatch({ type: "SET_TYPING", conversationId, userIds: [otherId] });
          setTimeout(() => {
            dispatch({ type: "SET_TYPING", conversationId, userIds: [] });
            const replies = [
              "haha yes!",
              "omg same",
              "let's goo",
              "wait really?",
              "that's so funny",
              "can't wait!",
              "sure thing!",
              "for real??",
            ];
            const reply = replies[Math.floor(Math.random() * replies.length)];
            dispatch({
              type: "SEND_MESSAGE",
              message: {
                conversationId,
                senderId: otherId,
                type: "text",
                content: reply,
                status: "delivered",
                opened: false,
              },
            });
          }, 1500 + Math.random() * 2000);
        }, delay);
      }
    }
  }

  function getUser(id: string): User | undefined {
    if (state.currentUser?.id === id) return state.currentUser;
    return state.users.find((u) => u.id === id);
  }

  function getConversationName(conv: Conversation): string {
    if (conv.isGroup && conv.name) return conv.name;
    const other = getOtherParticipant(conv);
    return other?.name ?? "Unknown";
  }

  function getOtherParticipant(conv: Conversation): User | undefined {
    const otherId = conv.participantIds.find(
      (id) => id !== state.currentUser?.id
    );
    return otherId ? getUser(otherId) : undefined;
  }

  return (
    <AppContext.Provider
      value={{ state, dispatch, sendMessage, getUser, getConversationName, getOtherParticipant }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
