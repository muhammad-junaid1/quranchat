# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Artifacts

### SnapChat Clone (`artifacts/snapchat-clone`)
- **Type**: react-vite
- **Path**: `/`
- **Description**: Fully functional Snapchat clone with local storage persistence
- **Features**:
  - No signup required - just name + username stored in localStorage
  - Chat list with streaks (🔥), unread indicators, typing indicators
  - Real-time-like chat view with auto-replies
  - Text messages, image sharing (upload + stock photos), voice messages (via MediaRecorder API)
  - Snaps with delivered/opened status
  - Group chats and DMs
  - Profile editing, streak tracking
  - New chat creation with multiple friend selection (group chat support)
  - Responsive layout (mobile + desktop)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
