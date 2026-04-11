const BASE = "/api";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json", ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export interface ApiUser {
  id: string;
  name: string;
  username: string;
  colorTheme: string;
  createdAt: string;
  lastSeen: string;
  isOnline?: boolean;
}

export interface ApiMessage {
  id: string;
  conversationId: string;
  senderId: string;
  type: string;
  content: string;
  audioDuration?: number | null;
  status: string;
  parentMessageId?: string | null;
  createdAt: string;
  sender?: ApiUser;
  reactions?: ApiReaction[];
}

export interface ApiConversation {
  id: string;
  isGroup: boolean;
  name?: string;
  createdAt: string;
  lastActivity: string;
  members: ApiUser[];
  lastMessage: ApiMessage | null;
  streak: number;
  lastStreakDate?: string;
}

export interface ApiReaction {
  id: string;
  messageId: string;
  userId: string;
  emoji: string;
  createdAt: string;
}

export interface ApiReflection {
  id: string;
  userId: string;
  surahNum: number;
  ayahNum: number;
  text: string;
  isPublic: boolean;
  createdAt: string;
  user?: { id: string; name: string; colorTheme: string } | null;
}

export interface ApiFavorite {
  id: string;
  userId: string;
  surahNum: number;
  ayahNum: number;
  surahNameEn: string;
  surahNameAr: string;
  arabic: string;
  translation: string;
  createdAt: string;
}

export interface ApiStory {
  user: { id: string; name: string; colorTheme: string; username: string } | null;
  stories: Array<{ id: string; userId: string; content: string; createdAt: string; expiresAt: string; viewed: boolean }>;
}

export const api = {
  users: {
    register: (name: string, username: string, colorTheme: string): Promise<ApiUser> =>
      request("/users/register", { method: "POST", body: JSON.stringify({ name, username, colorTheme }) }),
    search: (q: string, excludeId: string): Promise<ApiUser[]> =>
      request(`/users/search?q=${encodeURIComponent(q)}&excludeId=${encodeURIComponent(excludeId)}`),
    get: (id: string): Promise<ApiUser> => request(`/users/${id}`),
    update: (id: string, data: { name?: string; colorTheme?: string }): Promise<ApiUser> =>
      request(`/users/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
    heartbeat: (id: string): Promise<void> => request(`/users/${id}/heartbeat`, { method: "POST" }),
  },
  conversations: {
    list: (userId: string): Promise<ApiConversation[]> =>
      request(`/conversations?userId=${encodeURIComponent(userId)}`),
    create: (creatorId: string, participantIds: string[], isGroup?: boolean, name?: string): Promise<ApiConversation> =>
      request("/conversations", { method: "POST", body: JSON.stringify({ creatorId, participantIds, isGroup, name }) }),
  },
  messages: {
    list: (conversationId: string, limit = 50): Promise<ApiMessage[]> =>
      request(`/conversations/${conversationId}/messages?limit=${limit}`),
    send: (conversationId: string, senderId: string, type: string, content: string, audioDuration?: number, parentMessageId?: string): Promise<ApiMessage> =>
      request(`/conversations/${conversationId}/messages`, {
        method: "POST",
        body: JSON.stringify({ senderId, type, content, audioDuration, parentMessageId }),
      }),
    markOpened: (conversationId: string, userId: string): Promise<void> =>
      request(`/conversations/${conversationId}/messages/opened`, { method: "PATCH", body: JSON.stringify({ userId }) }),
  },
  reactions: {
    toggle: (messageId: string, userId: string, emoji: string): Promise<{ action: string; reactions: ApiReaction[] }> =>
      request(`/messages/${messageId}/reactions`, { method: "POST", body: JSON.stringify({ userId, emoji }) }),
  },
  reflections: {
    list: (userId: string, surahNum: number, ayahNum: number): Promise<{ reflection: ApiReflection; user: ApiReflection["user"] }[]> =>
      request(`/reflections?userId=${userId}&surah=${surahNum}&ayah=${ayahNum}`),
    create: (data: { userId: string; surahNum: number; ayahNum: number; text: string; isPublic: boolean }): Promise<ApiReflection> =>
      request("/reflections", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, userId: string, data: { text: string; isPublic: boolean }): Promise<ApiReflection> =>
      request(`/reflections/${id}`, { method: "PATCH", body: JSON.stringify({ ...data, userId }) }),
    delete: (id: string, userId: string): Promise<void> =>
      request(`/reflections/${id}?userId=${userId}`, { method: "DELETE" }),
  },
  favorites: {
    list: (userId: string): Promise<ApiFavorite[]> => request(`/favorites?userId=${userId}`),
    add: (data: { userId: string; surahNum: number; ayahNum: number; surahNameEn: string; surahNameAr: string; arabic: string; translation: string }): Promise<ApiFavorite> =>
      request("/favorites", { method: "POST", body: JSON.stringify(data) }),
    remove: (userId: string, surahNum: number, ayahNum: number): Promise<void> =>
      request(`/favorites?userId=${userId}&surah=${surahNum}&ayah=${ayahNum}`, { method: "DELETE" }),
  },
  stories: {
    list: (userId: string): Promise<ApiStory[]> => request(`/stories?userId=${userId}`),
    create: (userId: string, content: string): Promise<unknown> =>
      request("/stories", { method: "POST", body: JSON.stringify({ userId, content }) }),
    view: (id: string, userId: string): Promise<void> =>
      request(`/stories/${id}/view`, { method: "POST", body: JSON.stringify({ userId }) }),
  },
};
