# Snapchat Clone — Project Overview

A fully functional Snapchat clone built with React+Vite (frontend) and Express+Node.js (backend), featuring real-time messaging via WebSocket.

## Architecture

### Monorepo Structure
- `artifacts/snapchat-clone/` — React+Vite frontend (served at `/`)
- `artifacts/api-server/` — Express REST API + WebSocket server (served at `/api` and `/ws`)
- `lib/db/` — Drizzle ORM schema and database client (`@workspace/db`)

### Database (PostgreSQL)
Four tables managed via Drizzle ORM:
- **users** — id, name, username (unique), colorTheme, createdAt, lastSeen
- **conversations** — id, isGroup, name, createdAt, lastActivity
- **conversation_members** — conversationId, userId, joinedAt, streak, lastStreakDate
- **messages** — id, conversationId, senderId, type, content, audioDuration, status, createdAt

## Features

### Auth
- No traditional auth — register with name + username
- Same username = sign back in (upserts the record, updates name/color)
- Session stored in `localStorage` as `snap_session` key

### Real-time
- WebSocket server at `/ws?userId=<uuid>`
- Events: `message:new`, `typing:start`, `typing:stop`, `user:online`, `user:offline`
- Auto-reconnect with exponential backoff

### Messaging
- Text messages, image sharing (base64 or URL), voice messages (base64 WebM)
- Snap delivery/opened status with visual indicators
- Emoji picker via `@emoji-mart/react`
- Voice recording via MediaRecorder API, stored as base64 in DB

### Streaks
- Per-user per-conversation streak counter
- Increments on consecutive-day messages
- Resets if > 1 day gap

### UI/UX
- Black & white primary theme (dark: `#141414`/`#1a1a1a`)
- Per-user accent color (12 presets, chosen at onboarding or profile edit)
- Group chat creation (select multiple users)
- Online presence indicators
- Typing indicators with bouncing dots
- Mobile-responsive: sidebar hides when viewing chat

## Key Files

### Backend
- `artifacts/api-server/src/index.ts` — HTTP server setup with WebSocket
- `artifacts/api-server/src/lib/websocket.ts` — WebSocket server + broadcast logic
- `artifacts/api-server/src/routes/users.ts` — User registration, search, heartbeat
- `artifacts/api-server/src/routes/conversations.ts` — Conversation CRUD + streak logic
- `artifacts/api-server/src/routes/messages.ts` — Message send/list/mark-opened

### Frontend
- `artifacts/snapchat-clone/src/lib/api.ts` — REST API client
- `artifacts/snapchat-clone/src/lib/ws.ts` — WebSocket client (singleton)
- `artifacts/snapchat-clone/src/lib/context.tsx` — React context with all state
- `artifacts/snapchat-clone/src/pages/Onboarding.tsx` — Color picker + registration form
- `artifacts/snapchat-clone/src/pages/MainLayout.tsx` — Sidebar + chat area
- `artifacts/snapchat-clone/src/components/ChatView.tsx` — Messages, voice, emoji, images
- `artifacts/snapchat-clone/src/components/NewChatModal.tsx` — User search + group creation
- `artifacts/snapchat-clone/src/components/ProfileModal.tsx` — Edit name/color, sign out

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /api/users/register | Register or sign in |
| GET | /api/users/search?q=&excludeId= | Search users |
| GET | /api/users/:id | Get user by ID |
| PATCH | /api/users/:id | Update name/color |
| POST | /api/users/:id/heartbeat | Update lastSeen |
| GET | /api/conversations?userId= | List user's conversations |
| POST | /api/conversations | Create conversation |
| GET | /api/conversations/:id/messages | Get messages |
| POST | /api/conversations/:id/messages | Send message |
| PATCH | /api/conversations/:id/messages/opened | Mark as opened |

## Environment Variables
- `DATABASE_URL` — PostgreSQL connection string (auto-provisioned)
- `SESSION_SECRET` — Secret for session management
- `PORT` — Auto-assigned per artifact

## Tech Stack
- React 19 + TypeScript + Vite 7
- Tailwind CSS v4 + shadcn/ui
- Express.js + ws (WebSocket)
- Drizzle ORM + PostgreSQL
- @emoji-mart/react for emoji picker
- pnpm workspaces monorepo
