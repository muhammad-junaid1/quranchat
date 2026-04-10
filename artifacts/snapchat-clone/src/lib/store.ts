import { generateId, generateAvatarColor } from "./utils";
export { generateId } from "./utils";

export type MessageType = "text" | "image" | "voice" | "snap";
export type MessageStatus = "sending" | "delivered" | "opened" | "screenshot";

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  type: MessageType;
  content: string; // text content, base64 image, or voice duration string
  timestamp: number;
  status: MessageStatus;
  duration?: number; // for voice messages in seconds
  opened?: boolean;
}

export interface Conversation {
  id: string;
  isGroup: boolean;
  name?: string; // for groups
  participantIds: string[];
  lastMessage?: Message;
  lastActivity: number;
  streak: number;
  streakEmoji?: string;
  unread: boolean;
  typing?: string[]; // user IDs currently typing
}

export interface User {
  id: string;
  name: string;
  username: string;
  bitmoji?: string; // avatar color
  isOnline?: boolean;
  lastSeen?: number;
}

export interface AppState {
  currentUser: User | null;
  users: User[];
  conversations: Conversation[];
  messages: Record<string, Message[]>;
}

const STORAGE_KEY = "snapchat_clone_state";

function getDefaultUsers(): User[] {
  return [
    { id: "sophie", name: "Sophie", username: "sophie_s", bitmoji: "#FF6B6B", isOnline: true },
    { id: "ben", name: "Ben", username: "ben_t", bitmoji: "#4ECDC4", isOnline: true },
    { id: "julie", name: "Julie", username: "julie_hearts", bitmoji: "#BB8FCE" },
    { id: "beatriz", name: "Beatriz M", username: "beatriz_m", bitmoji: "#45B7D1", isOnline: true },
    { id: "moe", name: "Moe S", username: "moe_snaps", bitmoji: "#F7DC6F" },
    { id: "andy", name: "Andy G", username: "andyg", bitmoji: "#82E0AA" },
    { id: "callum", name: "Callum B", username: "callumb", bitmoji: "#F1948A" },
    { id: "jess", name: "Jess Alan", username: "jessalan", bitmoji: "#AED6F1" },
    { id: "alex", name: "Alex R", username: "alex_r", bitmoji: "#FAD7A0" },
    { id: "chris", name: "Chris N", username: "chrisn", bitmoji: "#98D8C8" },
  ];
}

function getDefaultConversations(meId: string): Conversation[] {
  const now = Date.now();
  return [
    {
      id: "conv_roomies",
      isGroup: true,
      name: "Roomies",
      participantIds: [meId, "sophie", "ben", "jen"],
      lastActivity: now - 16 * 60000,
      streak: 0,
      unread: true,
    },
    {
      id: "conv_julie",
      isGroup: false,
      participantIds: [meId, "julie"],
      lastActivity: now - 16 * 60000,
      streak: 29,
      streakEmoji: "🔥",
      unread: true,
    },
    {
      id: "conv_beatriz",
      isGroup: false,
      participantIds: [meId, "beatriz"],
      lastActivity: now - 20 * 60000,
      streak: 0,
      unread: false,
      typing: ["beatriz"],
    },
    {
      id: "conv_starfish",
      isGroup: true,
      name: "Starfish Squad",
      participantIds: [meId, "sophie", "moe", "andy"],
      lastActivity: now - 16 * 60000,
      streak: 0,
      unread: true,
    },
    {
      id: "conv_moe",
      isGroup: false,
      participantIds: [meId, "moe"],
      lastActivity: now - 25 * 60000,
      streak: 29,
      streakEmoji: "🔥",
      unread: false,
    },
    {
      id: "conv_andy",
      isGroup: false,
      participantIds: [meId, "andy"],
      lastActivity: now - 60 * 60000,
      streak: 0,
      unread: false,
    },
    {
      id: "conv_callum",
      isGroup: false,
      participantIds: [meId, "callum"],
      lastActivity: now - 60 * 60000,
      streak: 0,
      unread: false,
    },
    {
      id: "conv_jess",
      isGroup: false,
      participantIds: [meId, "jess"],
      lastActivity: now - 60 * 60000,
      streak: 0,
      unread: false,
    },
  ];
}

function getDefaultMessages(meId: string): Record<string, Message[]> {
  const now = Date.now();
  return {
    conv_roomies: [
      {
        id: generateId(),
        conversationId: "conv_roomies",
        senderId: "sophie",
        type: "text",
        content: "Anyone wanna grab coffee?",
        timestamp: now - 20 * 60000,
        status: "opened",
      },
      {
        id: generateId(),
        conversationId: "conv_roomies",
        senderId: "ben",
        type: "text",
        content: "I'm at the sunny cafe. what do you want? can put in your order",
        timestamp: now - 18 * 60000,
        status: "opened",
      },
      {
        id: generateId(),
        conversationId: "conv_roomies",
        senderId: meId,
        type: "text",
        content: "ur the best! iced latte pls",
        timestamp: now - 17 * 60000,
        status: "delivered",
      },
      {
        id: generateId(),
        conversationId: "conv_roomies",
        senderId: "sophie",
        type: "image",
        content: "https://images.unsplash.com/photo-1499636136210-6f4ee915583e?w=300&q=80",
        timestamp: now - 16 * 60000,
        status: "opened",
      },
      {
        id: generateId(),
        conversationId: "conv_roomies",
        senderId: meId,
        type: "snap",
        content: "delivered",
        timestamp: now - 14 * 60000,
        status: "delivered",
      },
    ],
    conv_julie: [
      {
        id: generateId(),
        conversationId: "conv_julie",
        senderId: "julie",
        type: "text",
        content: "omg did you see that show last night?? 😭",
        timestamp: now - 30 * 60000,
        status: "opened",
      },
      {
        id: generateId(),
        conversationId: "conv_julie",
        senderId: meId,
        type: "text",
        content: "YES I was literally crying the whole time",
        timestamp: now - 29 * 60000,
        status: "delivered",
      },
      {
        id: generateId(),
        conversationId: "conv_julie",
        senderId: "julie",
        type: "voice",
        content: "voice_message",
        duration: 12,
        timestamp: now - 16 * 60000,
        status: "opened",
      },
    ],
    conv_beatriz: [
      {
        id: generateId(),
        conversationId: "conv_beatriz",
        senderId: "beatriz",
        type: "text",
        content: "Hey! You free this weekend?",
        timestamp: now - 2 * 3600000,
        status: "opened",
      },
      {
        id: generateId(),
        conversationId: "conv_beatriz",
        senderId: meId,
        type: "text",
        content: "Yeah totally! What's up?",
        timestamp: now - 1.5 * 3600000,
        status: "delivered",
      },
    ],
    conv_moe: [
      {
        id: generateId(),
        conversationId: "conv_moe",
        senderId: "moe",
        type: "snap",
        content: "delivered",
        timestamp: now - 25 * 60000,
        status: "delivered",
      },
    ],
    conv_andy: [
      {
        id: generateId(),
        conversationId: "conv_andy",
        senderId: "andy",
        type: "image",
        content: "screenshot",
        timestamp: now - 3600000,
        status: "screenshot",
      },
    ],
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return {
    currentUser: null,
    users: getDefaultUsers(),
    conversations: [],
    messages: {},
  };
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function initializeUserState(meId: string): Partial<AppState> {
  const users = getDefaultUsers();
  const conversations = getDefaultConversations(meId);
  const messages = getDefaultMessages(meId);
  return { users, conversations, messages };
}
