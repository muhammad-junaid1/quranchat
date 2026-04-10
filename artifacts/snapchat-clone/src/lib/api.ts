const BASE = "/api";

async function request<T>(
  path: string,
  options?: RequestInit
): Promise<T> {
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
  audioDuration?: number;
  status: string;
  createdAt: string;
  sender?: ApiUser;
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

export const api = {
  users: {
    register(name: string, username: string, colorTheme: string): Promise<ApiUser> {
      return request("/users/register", {
        method: "POST",
        body: JSON.stringify({ name, username, colorTheme }),
      });
    },
    search(q: string, excludeId: string): Promise<ApiUser[]> {
      return request(`/users/search?q=${encodeURIComponent(q)}&excludeId=${encodeURIComponent(excludeId)}`);
    },
    get(id: string): Promise<ApiUser> {
      return request(`/users/${id}`);
    },
    update(id: string, data: { name?: string; colorTheme?: string }): Promise<ApiUser> {
      return request(`/users/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
    },
    heartbeat(id: string): Promise<void> {
      return request(`/users/${id}/heartbeat`, { method: "POST" });
    },
  },
  conversations: {
    list(userId: string): Promise<ApiConversation[]> {
      return request(`/conversations?userId=${encodeURIComponent(userId)}`);
    },
    create(creatorId: string, participantIds: string[], isGroup?: boolean, name?: string): Promise<ApiConversation> {
      return request("/conversations", {
        method: "POST",
        body: JSON.stringify({ creatorId, participantIds, isGroup, name }),
      });
    },
  },
  messages: {
    list(conversationId: string, limit?: number): Promise<ApiMessage[]> {
      return request(`/conversations/${conversationId}/messages?limit=${limit || 50}`);
    },
    send(
      conversationId: string,
      senderId: string,
      type: string,
      content: string,
      audioDuration?: number
    ): Promise<ApiMessage> {
      return request(`/conversations/${conversationId}/messages`, {
        method: "POST",
        body: JSON.stringify({ senderId, type, content, audioDuration }),
      });
    },
    markOpened(conversationId: string, userId: string): Promise<void> {
      return request(`/conversations/${conversationId}/messages/opened`, {
        method: "PATCH",
        body: JSON.stringify({ userId }),
      });
    },
  },
};
