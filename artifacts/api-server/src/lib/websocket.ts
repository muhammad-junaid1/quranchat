import { WebSocketServer, WebSocket } from "ws";
import { IncomingMessage, Server } from "http";
import { logger } from "./logger";

interface Client {
  ws: WebSocket;
  userId: string;
  conversationIds: Set<string>;
}

const clients = new Map<string, Client>();

export function setupWebSocket(server: Server): void {
  const wss = new WebSocketServer({ server, path: "/ws" });

  wss.on("connection", (ws: WebSocket, req: IncomingMessage) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const userId = url.searchParams.get("userId");

    if (!userId) {
      ws.close(1008, "Missing userId");
      return;
    }

    const client: Client = { ws, userId, conversationIds: new Set() };
    clients.set(userId, client);

    logger.info({ userId }, "WebSocket client connected");

    // Broadcast online status
    broadcast({ type: "user:online", userId }, userId);

    ws.on("message", (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        handleMessage(client, data);
      } catch {
        // ignore malformed
      }
    });

    ws.on("close", () => {
      clients.delete(userId);
      logger.info({ userId }, "WebSocket client disconnected");
      broadcast({ type: "user:offline", userId }, userId);
    });

    ws.on("error", (err) => {
      logger.error({ err, userId }, "WebSocket error");
    });
  });
}

function handleMessage(client: Client, data: Record<string, unknown>): void {
  switch (data.type) {
    case "subscribe": {
      const convId = data.conversationId as string;
      if (convId) client.conversationIds.add(convId);
      break;
    }
    case "unsubscribe": {
      const convId = data.conversationId as string;
      if (convId) client.conversationIds.delete(convId);
      break;
    }
    case "typing:start":
    case "typing:stop": {
      const convId = data.conversationId as string;
      broadcastToConversation(convId, {
        type: data.type,
        conversationId: convId,
        userId: client.userId,
        userName: data.userName,
      }, client.userId);
      break;
    }
  }
}

export function broadcastToConversation(
  conversationId: string,
  payload: Record<string, unknown>,
  excludeUserId?: string,
  memberIds?: string[]
): void {
  const json = JSON.stringify(payload);
  for (const [userId, client] of clients) {
    if (excludeUserId && userId === excludeUserId) continue;
    if (memberIds && !memberIds.includes(userId)) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(json);
    }
  }
}

export function broadcastMessage(
  conversationId: string,
  message: Record<string, unknown>,
  senderUserId: string,
  memberIds: string[]
): void {
  broadcastToConversation(
    conversationId,
    { type: "message:new", conversationId, message },
    senderUserId,
    memberIds
  );
}

function broadcast(payload: Record<string, unknown>, excludeUserId?: string): void {
  const json = JSON.stringify(payload);
  for (const [userId, client] of clients) {
    if (excludeUserId && userId === excludeUserId) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(json);
    }
  }
}

export function getOnlineUsers(): string[] {
  return Array.from(clients.keys());
}
