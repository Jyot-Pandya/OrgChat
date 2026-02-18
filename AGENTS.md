# AGENTS.md — OrgChat

## Project Overview

OrgChat is a Next.js application that lets users import ChatGPT and Gemini chat
exports, auto-categorize them with AI (OpenAI, Gemini, or local Ollama), and
manage/export their organized conversations. Built with Next.js 16 (App Router),
TypeScript (strict), Tailwind CSS v4, shadcn/ui, and local MongoDB.

## Build / Lint / Test Commands

```bash
npm run dev          # Start dev server (http://localhost:3000)
npm run build        # Production build — also runs TypeScript type checking
npm run start        # Start production server
npm run lint         # ESLint (eslint-config-next: core-web-vitals + typescript)
npx tsc --noEmit     # Type-check only, no output
```

**No test framework is configured yet.** When one is added (likely Vitest), expect:
```bash
npm test                             # Run all tests
npx vitest run src/lib/foo.test.ts   # Run a single test file
npx vitest run -t "test name"        # Run a single test by name
```

## Tech Stack

| Layer        | Technology                                           |
|------------- |------------------------------------------------------|
| Framework    | Next.js 16 (App Router, React Server Components)     |
| Language     | TypeScript 5 (strict mode)                           |
| Styling      | Tailwind CSS v4, CSS variables, `cn()` utility       |
| Components   | shadcn/ui (new-york style), Lucide React icons       |
| Database     | MongoDB (local) via Mongoose                         |
| AI Providers | OpenAI API, Google Gemini API, Ollama (local)        |
| Package Mgr  | npm                                                  |

## Project Structure

```
src/
├── app/                     # Next.js App Router pages and layouts
│   ├── layout.tsx           # Root layout
│   ├── page.tsx             # Home / dashboard
│   ├── globals.css          # Tailwind + shadcn CSS variables
│   ├── import/page.tsx      # Upload & import page
│   ├── chats/page.tsx       # Browse chats
│   ├── chats/[id]/page.tsx  # Chat detail view
│   ├── settings/page.tsx    # AI provider configuration
│   └── api/                 # API route handlers (Route Handlers)
│       ├── chats/route.ts
│       ├── categorize/route.ts
│       └── ollama/models/route.ts
├── components/
│   ├── ui/                  # shadcn/ui primitives (do NOT edit manually)
│   └── *.tsx                # App-specific components
├── lib/
│   ├── utils.ts             # cn() and shared utilities
│   ├── db/                  # MongoDB connection and Mongoose models
│   ├── parsers/             # ChatGPT and Gemini export parsers
│   ├── ai/                  # AI categorization logic and provider adapters
│   └── export/              # Export to JSON, CSV, Markdown, PDF
├── hooks/                   # Custom React hooks
└── types/                   # Shared TypeScript types and interfaces
```

## Code Style Guidelines

### TypeScript

- **Strict mode is enabled.** Never use `any` without justification. Prefer
  `unknown` for truly unknown types, then narrow.
- Use `interface` for object shapes that may be extended; use `type` for unions,
  intersections, and computed types.
- Use `type`-only imports for types: `import type { Foo } from "./bar"`.
- Export types alongside their module; place shared types in `src/types/`.

### Imports — Ordering

Group imports in this order, separated by blank lines:

```typescript
// 1. React / Next.js
import { useState } from "react";
import type { Metadata } from "next";

// 2. Third-party libraries
import { z } from "zod";
import mongoose from "mongoose";

// 3. Internal aliases (@/*)
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

// 4. Relative imports
import { parseChat } from "./helpers";
```

Always use the `@/*` path alias (mapped to `src/*`). Never use `../../` beyond
one level — prefer the alias instead.

### Naming Conventions

| Thing              | Convention         | Example                        |
|--------------------|--------------------|--------------------------------|
| Files / dirs       | kebab-case         | `chat-list.tsx`, `ai/`         |
| React components   | PascalCase         | `ChatList`, `FileUpload`       |
| Functions / vars   | camelCase          | `parseConversation`, `isReady` |
| Constants          | UPPER_SNAKE_CASE   | `MAX_BATCH_SIZE`               |
| Types / Interfaces | PascalCase         | `ChatMessage`, `AIProvider`    |
| API route files    | `route.ts`         | `src/app/api/chats/route.ts`   |
| Mongoose models    | PascalCase singular| `Chat`, `Category`             |
| CSS variables      | kebab-case         | `--sidebar-foreground`         |

### Components

- **React Server Components (RSC) by default.** Only add `"use client"` when
  the component needs hooks, event handlers, or browser APIs.
- Use shadcn/ui primitives from `@/components/ui/` — do NOT edit files in `ui/`
  manually; use `npx shadcn@latest add <component>` to add new ones.
- Use the `cn()` utility from `@/lib/utils` to merge Tailwind classes:
  ```tsx
  <div className={cn("flex gap-2", isActive && "bg-accent")} />
  ```
- Use Lucide React for icons: `import { Star } from "lucide-react"`.
- Prefer named default exports for page components:
  ```tsx
  export default function ChatsPage() { ... }
  ```

### Styling

- **Tailwind CSS v4** — all styling via utility classes, no CSS modules.
- Use shadcn CSS variables for theming (`bg-background`, `text-foreground`,
  `border-border`, etc.). Never hard-code colors.
- Dark mode is class-based (`.dark` on ancestor). Use `dark:` variant.
- Responsive design: mobile-first with `sm:`, `md:`, `lg:` breakpoints.

### API Routes (Route Handlers)

- Use Next.js Route Handlers in `src/app/api/`.
- Always validate request bodies (use Zod schemas).
- Return `NextResponse.json()` with appropriate status codes.
- Wrap handler logic in try/catch; return `{ error: string }` on failure.
- Pattern:
  ```typescript
  import { NextRequest, NextResponse } from "next/server";

  export async function GET(request: NextRequest) {
    try {
      // ... logic
      return NextResponse.json({ data });
    } catch (error) {
      console.error("GET /api/chats failed:", error);
      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 }
      );
    }
  }
  ```

### Error Handling

- API routes: always try/catch, log with context, return structured error JSON.
- Client components: use error boundaries for render errors. Use toast/sonner
  notifications for user-facing action errors.
- Parsers: throw descriptive errors
  (`throw new Error("Invalid ChatGPT export: missing 'mapping' field")`).
  Callers should catch and surface to the user.
- Never silently swallow errors. At minimum, `console.error` with context.

### Database (MongoDB / Mongoose)

- Connection singleton in `src/lib/db/mongodb.ts` — reuse across API routes.
- Mongoose models in `src/lib/db/models/`. Define schemas with TypeScript
  interfaces using `mongoose.InferSchemaType` or explicit interfaces.
- Always create indexes for fields used in queries and filters.

### Environment Variables

- Store secrets in `.env.local` (git-ignored by default).
- Access via `process.env.VARIABLE_NAME` in server code only.
- Prefix with `NEXT_PUBLIC_` only for values safe to expose to the browser.
- Expected variables:
  ```
  MONGODB_URI=mongodb://localhost:27017/orgchat
  ```

## Key Architectural Decisions

1. **File parsing is client-side** — user data stays in the browser during
   import. Only normalized chat data is sent to the API for storage.
2. **AI categorization goes through Next.js API routes** — the server proxies
   requests to OpenAI, Gemini, or Ollama so API keys stay server-side.
3. **No authentication** — single-user local tool. All data shares one MongoDB.
4. **shadcn/ui components are vendored** in `src/components/ui/` — they are
   copy-pasted by the CLI and can be customized, but prefer using the CLI to
   add/update them rather than manual edits.
