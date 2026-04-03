# Threads Bot — Architecture

This document describes the project structure, data flow, and design decisions.

---

## Folder Structure

```
src/
├── config/           # Configuration and constants
│   ├── env.ts        # Zod-based env validation (loadEnv)
│   ├── constants.ts  # PROMPT, AI_CONFIG, PATH_CONFIG, HOOK_INTENTS, TOPIC_BUCKETS,
│   │                 # BANNED_PHRASES, QUALITY_FILTER, CTA_POLICY, POST_MODE_POLICY,
│   │                 # VPN_ANGLES, CARDS_ANGLES, SCHEDULE_CONFIG, THREADS_MAX_LENGTH
│   └── index.ts      # Re-exports from env.ts and constants.ts
├── types/            # Shared TypeScript types
│   └── index.ts      # PostCache, PublishResult, DraftPost, BotState, PostLogEntry, etc.
├── core/             # Reusable contracts and errors
│   ├── errors.ts     # AppError, ConfigError, AIProviderError, ThreadsAPIError
│   ├── interfaces.ts # IAIPostProvider, IThreadsPublisher, IPostCacheStore, GeneratePostOptions
│   └── index.ts
├── utils/            # Pure helpers
│   ├── logger.ts     # Pino-based structured logger
│   ├── delay.ts      # Promise-based delay
│   ├── string.ts     # truncate
│   └── index.ts
├── services/         # Business logic (one concern per module)
│   ├── GeminiService.ts      # AI post generation — hook intent, post mode, CTA, quality filter
│   ├── ThreadsService.ts     # Threads API publish (implements IThreadsPublisher)
│   ├── PostCacheService.ts   # File-based post cache (implements IPostCacheStore)
│   ├── PostLogService.ts     # Append-only post history log (data/post-log.json)
│   ├── BotStateService.ts    # Paused flag + pending draft (data/bot-state.json)
│   ├── TelegramBotService.ts # Telegram bot: commands, inline approval keyboard, draft flow
│   └── index.ts
├── app/              # Application entry and orchestration
│   ├── runBot.ts     # runBot(deps) — direct publish cycle (used in --once mode)
│   ├── scheduler.ts  # schedulePosts(tick) — node-cron daily slot(s) with random variation
│   └── index.ts      # buildContainer(), createScheduleTick(), main()
└── index.ts          # Entry point
```

**Layer responsibilities:**
- **config** — env (Zod) and all generation constants. No business logic.
- **types** — all shared interfaces and types.
- **core** — interface contracts (ports) and shared errors. No I/O.
- **utils** — pure helpers. No business rules.
- **services** — I/O implementations of core interfaces + Telegram bot.
- **app** — composes services via DI, runs the bot in a chosen mode.

---

## Data Flow

### Scheduled flow (Telegram approval)

```
scheduler tick
    └─► createScheduleTick()
            ├─ botState.isPaused() → skip if true
            ├─ aiProvider.getRandomTopic() + getRandomHookIntent()
            ├─ aiProvider.generatePost({ topic, hookIntent })
            │       └─ pickCtaMode() + pickPostMode() → callGemini()
            │            → banned phrase check → quality filter → retry (up to 4x)
            ├─ postLog.isDuplicate(text) → regenerate once if duplicate
            ├─ botState.setDraft(draft)
            └─ telegramBot.sendDraftForApproval(draft)
                    └─ Telegram message with ✅ Publish / 🔄 Regenerate buttons

admin taps ✅ Publish
    └─► callback_query: 'approve'
            ├─ threadsPublisher.publish(draft.text)
            ├─ postLog.add({ text, topic, status: 'published' })
            └─ botState.setDraft(null)
```

### Manual /generate flow

```
/generate [mode]
    └─► parse mode (vpn / cards / topical / custom / none)
    ├─ aiProvider.generatePost({ customAngle, hookIntent, ctaMode, postMode })
    ├─ postLog.isDuplicate() → regenerate once if duplicate
    ├─ botState.setDraft(draft)
    └─ ctx.reply(formatDraft(draft)) with inline keyboard
```

### Direct publish flow (--once / no Telegram)

```
runBot(deps)
    ├─ cache.get() → use cached post if present (retry from previous failure)
    ├─ aiProvider.generatePost() × up to 3 attempts (duplicate check)
    ├─ threadsPublisher.publish(text)
    ├─ on success: cache.set(null), postLog.add(published)
    └─ on failure: cache.set(post), postLog.add(failed), rethrow
```

---

## Content Generation System

### GeminiService

The core generation pipeline inside `GeminiService.generatePost()`:

1. Resolve `topic` (from options, or `getRandomTopic()`)
2. Resolve `hookIntent` (from options, or `getRandomHookIntent()`)
3. Resolve `ctaMode` (from options, or `pickCtaMode()` by CTA_POLICY weights)
4. Resolve `postMode` (from options, or `pickPostMode()` by POST_MODE_POLICY weights)
5. Call Gemini with prompt containing `{TOPIC}`, `{HOOK_INTENT}`, `{CTA_INSTRUCTION}`, `{POST_MODE_INSTRUCTION}`
6. On each attempt: check banned phrases → check quality filter → accept or retry
7. Vary hook intent on each retry for diversity

### Hook Intents (12)

`ragebait`, `contrarian_take`, `annoying_truth`, `uncomfortable_observation`, `petty_observation`, `internet_truth`, `cultural_comparison`, `absurd_but_true`, `dry_joke`, `social_friction`, `blocked_access_frustration`, `everyone_pretends`

### Post Modes

Mode is always picked randomly on each generation — there is no Telegram command to force a specific mode.

| Mode | Weight | Behaviour |
|---|---|---|
| `default` | 55% | Standard post |
| `question` | 25% | Ends with a natural question ("или это только у меня?") |
| `story` | 15% | Micro-story: situation → twist → conclusion |
| `question_story` | 5% | Micro-story + question |

**To change the distribution:** edit `POST_MODE_POLICY` in `src/config/constants.ts`. Weights must sum to `1.0`. Set a weight to `0` to disable a mode entirely.

### CTA Policy

CTA mode is also picked randomly per post, unless overridden by a `/generate vpn*` or `/generate cards*` command (those force `vpn_mention` or `cards_mention` respectively).

| Mode | Weight | Behaviour |
|---|---|---|
| `none` | 80% | Pure engagement, no CTA |
| `soft_curiosity` | 15% | Soft nudge toward profile ("ссылка в профиле если понимаешь") |
| `vpn_mention` | 4% | Mentions blocked access + bio link |
| `cards_mention` | 1% | Mentions payment friction + bio link |

**To change the distribution:** edit `CTA_POLICY` in `src/config/constants.ts`. Weights must sum to `1.0`.

### Quality Filter

Posts are rejected and regenerated if they contain:
- `genericOpeners` — in the first sentence (15 patterns)
- `aiPatterns` — anywhere in the text (16 patterns)
- `linkedinPatterns` — "рад поделиться", "горжусь тем", etc. (8 patterns)
- `weakEndings` — in the last sentence (8 patterns)
- More than 4 newlines (too blog-post-like)

---

## Key State Files

| File | Managed by | Purpose |
|---|---|---|
| `data/bot-state.json` | `BotStateService` | Paused flag + current pending draft |
| `data/post-log.json` | `PostLogService` | Append-only history (published / rejected / failed) |
| `data/post-cache.json` | `PostCacheService` | Retry cache when Threads publish fails |
| `data/textStyle.txt` | manual | Optional persona context appended to Gemini prompt |

All files are created on first run. Mount `./data` as a Docker volume to persist across restarts.

---

## Startup Modes

Controlled by `Bun.argv`:

| CLI arg | Behaviour |
|---|---|
| *(none)* | Scheduler + Telegram polling (normal) |
| `--once` | `runBot()` once then `process.exit(0)` |
| `--bot` | Telegram polling only, no scheduler |

Corresponding npm scripts:

```bash
bun start          # normal mode
bun run once       # --once
bun run bot        # --bot
bun dev            # watch mode (auto-reload)
```

---

## Environment Variables

Validated in `src/config/env.ts` via Zod.

**Required for posting:**
- `GEMINI_API_KEY`
- `THREADS_USER_ID`
- `THREADS_ACCESS_TOKEN`

**Required for Telegram approval flow:**
- `TELEGRAM_BOT_TOKEN`
- `TELEGRAM_ADMIN_ID`

**Optional:**
- `TELEGRAM_ADMIN_ID_2` — second admin
- `BOT_ACCESS_PASSWORD` — password for non-admin users
- `NODE_ENV` — `production` (JSON logs) or `development` (pretty logs)
- `LOG_LEVEL` — `trace` / `debug` / `info` / `warn` / `error`
- `TZ` — timezone for scheduler (e.g. `Europe/Vilnius`)
- `WEBHOOK_SECRET` — only needed for Vercel webhook deployment

Without Telegram vars the bot runs in auto-publish mode (no human review).

---

## Adding a New AI Provider

1. Implement `IAIPostProvider` from `src/core/interfaces.ts`:
   - `getRandomTopic(): Promise<string>`
   - `getRandomHookIntent(): string`
   - `generatePost(options?: string | GeneratePostOptions): Promise<string>`

2. Create `src/services/ClaudeService.ts` (or similar) implementing the interface.

3. In `src/app/index.ts` inside `buildContainer()`, swap:
   ```typescript
   // before:
   const aiProvider = new GeminiService(env.GEMINI_API_KEY!);
   // after:
   const aiProvider = new ClaudeService(env.CLAUDE_API_KEY!);
   ```

4. Add new env var to `src/config/env.ts` (Zod schema). No changes needed in `runBot`, scheduler, or Telegram service.
