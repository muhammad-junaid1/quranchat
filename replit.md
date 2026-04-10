# Ayat (آيات) — Quran Verse Sharing App

A full-stack web app for sharing Quran verses in real-time conversations. Built with React+Vite (frontend) and Express+Node.js (backend) with WebSocket support.

## Architecture

### Monorepo Structure
- `artifacts/snapchat-clone/` — React+Vite frontend (served at `/`)
- `artifacts/api-server/` — Express REST API + WebSocket server (served at `/api` and `/ws`)
- `lib/db/` — Drizzle ORM schema and database client (`@workspace/db`)

### Database (PostgreSQL)
- **users** — id, name, username (unique), colorTheme, createdAt, lastSeen
- **conversations** — id, isGroup, name, createdAt, lastActivity
- **conversation_members** — conversationId, userId, joinedAt, streak, lastStreakDate
- **messages** — id, conversationId, senderId, type, content, audioDuration, status, createdAt

## Core Features

### Auth
- No passwords — register with name + username (same username = sign back in)
- Session stored in localStorage as `snap_session`

### Optimistic Messaging
- Messages appear instantly when sent (before server confirmation)
- Failed messages show red "Failed · Tap to retry" with one-tap retry
- Pending messages stored in `pendingMessages` Map with local IDs (prefixed `local-`)

### Quran Reader
- Full-screen distraction-free reading mode
- Fetches from alquran.cloud API (Arabic: quran-uthmani, Translation: en.asad)
- Amiri Quran font for Arabic text, Inter for translation
- Arabic right-aligned with generous line-height for readability
- Bismillah header (except Surah 9 Al-Tawbah)
- Surah search and navigation (114 surahs)
- Translation toggle (EN on/off)
- Per-verse "Share verse" button on hover → opens conversation selector → sends verse as message

### Verse Messages
- Type: `"verse"` with JSON content: `{surah, ayah, surahNameAr, surahNameEn, arabic, translation}`
- Displayed as beautiful cards in chat with Arabic text, translation, and "Read in Quran" button
- Tapping "Read in Quran" opens reader at that surah/ayah
- Verse preview in conversation list shows surah name and ayah reference

### Streaks 🔥
- **Only count when Quran verses are exchanged** (type="verse"), not regular messages
- Per-user per-conversation streak counter
- Increments on consecutive-day verse exchanges, resets if > 1 day gap

### Real-time
- WebSocket at `/ws?userId=<uuid>`
- Events: `message:new`, `typing:start`, `typing:stop`, `user:online`, `user:offline`
- Auto-reconnect with exponential backoff

### Messaging
- Text, images (base64/URL), voice messages (MediaRecorder → base64 WebM)
- Emoji picker via `@emoji-mart/react`

## Key Files

### Backend
- `artifacts/api-server/src/index.ts` — HTTP+WebSocket server
- `artifacts/api-server/src/lib/websocket.ts` — WebSocket broadcast logic
- `artifacts/api-server/src/routes/conversations.ts` — CRUD + streak (verse-only)
- `artifacts/api-server/src/routes/messages.ts` — Send/list/mark-opened
- `artifacts/api-server/src/routes/users.ts` — Register, search, heartbeat

### Frontend
- `src/lib/api.ts` — REST API client
- `src/lib/ws.ts` — WebSocket singleton with auto-reconnect
- `src/lib/context.tsx` — React context with optimistic message state
- `src/lib/quran.ts` — Quran API client with in-memory caching
- `src/pages/Onboarding.tsx` — Color picker + registration
- `src/pages/MainLayout.tsx` — Sidebar with "Read Quran" entry point
- `src/components/ChatView.tsx` — Messages, verse cards, voice, emoji, Quran button
- `src/components/QuranReader.tsx` — Full-screen Quran reading with verse sharing
- `src/components/NewChatModal.tsx` — User search + group creation

## Fonts
- **Amiri Quran** — for Quranic Arabic text in reader
- **Amiri** — for Arabic text in verse cards and UI elements
- **Inter** — for all Latin/English text

## API Endpoints
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/users/register | Register or sign in |
| GET | /api/users/search | Search users |
| PATCH | /api/users/:id | Update profile |
| POST | /api/users/:id/heartbeat | Update lastSeen |
| GET | /api/conversations | List user's conversations |
| POST | /api/conversations | Create conversation |
| GET | /api/conversations/:id/messages | Get messages |
| POST | /api/conversations/:id/messages | Send message (triggers streak if verse) |
| PATCH | /api/conversations/:id/messages/opened | Mark as opened |

## Env Variables
- `DATABASE_URL` — PostgreSQL connection (auto-provisioned)
- `SESSION_SECRET` — Session secret
- `PORT` — Auto-assigned per artifact
