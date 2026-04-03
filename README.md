# threads-bot

A Russian-language high-engagement Threads posting bot. Generates short, emotionally resonant posts, sends them to Telegram for review, then publishes to Threads on a schedule.

Content goal: maximize views, comments, and profile visits. Monetization (VPN / crypto cards referral) is secondary and subtle — handled via bio link, not post copy.

---

## What it does

- Generates posts via Google Gemini — Russian-language viral content with hook intents, post modes (question / story), and CTA policy
- Sends drafts to Telegram — you approve or regenerate before anything goes live
- Publishes to Threads via the official API
- Runs on a schedule (one post per day by default, configurable)
- Persists draft state, post history, and paused/resume flag across restarts

---

## Prerequisites

- [Docker + Docker Compose](https://docs.docker.com/get-docker/) — for the Docker path
- Or [Bun](https://bun.sh) v1.x — for running locally without Docker
- A Google Gemini API key — [get one here](https://aistudio.google.com/app/apikey)
- Threads API credentials (User ID + Access Token) — from [Meta developer dashboard](https://developers.facebook.com/)
- A Telegram bot token — create one with [@BotFather](https://t.me/BotFather)
- Your Telegram user ID — get it from [@userinfobot](https://t.me/userinfobot)

---

## Required environment variables

Copy `.env.example` to `.env` and fill in:

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | yes | Google Gemini API key |
| `THREADS_USER_ID` | yes | Your Threads user ID |
| `THREADS_ACCESS_TOKEN` | yes | Threads API access token |
| `TELEGRAM_BOT_TOKEN` | recommended | Telegram bot token for draft approval |
| `TELEGRAM_ADMIN_ID` | recommended | Your Telegram user ID (numeric) |
| `TZ` | recommended | Your timezone, e.g. `Europe/Vilnius` |
| `NODE_ENV` | no | `production` for JSON logs, `development` for pretty logs |
| `TELEGRAM_ADMIN_ID_2` | no | Second admin Telegram ID |
| `BOT_ACCESS_PASSWORD` | no | Password for non-admin Telegram access |
| `LOG_LEVEL` | no | `debug` / `info` / `warn` (default: `info`) |

Without `TELEGRAM_BOT_TOKEN` + `TELEGRAM_ADMIN_ID`, the bot auto-publishes on schedule without human review.

---

## Start with Docker Compose (recommended)

```bash
# 1. Copy and fill in your credentials
cp .env.example .env
# edit .env with your values

# 2. Create the data directory
mkdir -p data

# 3. Build and start
docker compose up --build

# Run in background
docker compose up --build -d

# Follow logs
docker compose logs -f
```

The bot starts, logs a startup summary, and waits for the scheduled post time (default: ~9:00 AM in your TZ).

---

## Start without Docker (Bun)

```bash
bun install
mkdir -p data
cp .env.example .env

# Run scheduler + Telegram polling (normal mode)
bun start

# Generate + publish once and exit (useful for testing)
bun run once

# Telegram bot only (no scheduler)
bun run bot

# Watch mode (auto-reload on file change)
bun dev
```

---

## Telegram commands

| Command | What it does |
|---|---|
| `/generate` | Generate a draft (random topic, random hook, random mode) |
| `/generate vpn` | VPN / blocked access angle, auto-adds soft bio nudge |
| `/generate vpn_access` | VPN / privacy / travel angle |
| `/generate vpn_blocked <service>` | Specific blocked service (e.g. `vpn_blocked Instagram`) |
| `/generate cards` | Payment / cards frustration angle |
| `/generate cards_access` | Cross-border payment angle |
| `/generate cards_blocked <topic>` | Specific payment topic |
| `/generate <any text>` | Generate a post about any custom topic or angle |
| `/approve` | Publish the current draft to Threads |
| `/reject` | Discard the current draft |
| `/post_now` | Generate and publish immediately (no review) |
| `/pause` | Pause scheduled posts |
| `/resume` | Resume scheduled posts |
| `/status` | Show current state, pending draft, recent post history |

---

## Posting flow

**Normal scheduled flow:**
1. Bot fires at scheduled time (~9:00 AM ± 30 min in your TZ)
2. Generates a post with a random hook intent + post mode → duplicate check → saves as draft
3. Sends draft to Telegram with **✅ Publish** / **🔄 Regenerate** buttons
4. You review: tap Publish → post goes live on Threads
5. Result logged to `data/post-log.json`

**Manual flow:**
- `/generate [mode]` → review in Telegram → `/approve` or `/reject`
- `/post_now` → publishes immediately without review

---

## Content generation

Each post is assembled from three independent random picks:

| Dimension | Options | Notes |
|---|---|---|
| **Hook intent** | 12 intents (ragebait, contrarian_take, annoying_truth, dry_joke, etc.) | Controls the opening angle |
| **Post mode** | default 55% · question 25% · story 15% · question+story 5% | Controls structure |
| **CTA mode** | none 80% · soft_curiosity 15% · vpn_mention 4% · cards_mention 1% | Controls closing |

**Post modes:**
- `default` — standard post, no forced structure
- `question` — ends with a natural question ("или это только у меня?")
- `story` — micro-story format: situation → twist → conclusion
- `question_story` — micro-story + question

Post mode is **always picked randomly** on each generation — there is no Telegram command to force a specific mode. To change the distribution, edit `POST_MODE_POLICY` in `src/config/constants.ts`:

```typescript
export const POST_MODE_POLICY: Record<PostMode, number> = {
  default: 0.55,        // 55% — standard post
  question: 0.25,       // 25% — ends with a question
  story: 0.15,          // 15% — micro-story format
  question_story: 0.05, // 5%  — story + question
};
```

Weights must sum to `1.0`. Set a mode to `0` to disable it entirely.

Similarly, CTA distribution is controlled by `CTA_POLICY` in the same file:

```typescript
export const CTA_POLICY: Record<CtaMode, number> = {
  none: 0.80,
  soft_curiosity: 0.15,
  vpn_mention: 0.04,
  cards_mention: 0.01,
};
```

**VPN/cards commands** override CTA mode to `vpn_mention` or `cards_mention` automatically, regardless of policy weights.

The prompt also applies STEPPS viral mechanics: trigger from real life, genuine emotion, social currency, public pattern recognition, open loop to drive comments.

---

## First real-world test

1. Start the bot (`docker compose up --build` or `bun start`)
2. Confirm startup log — check `telegramEnabled: true`
3. Open your Telegram bot → send `/generate`
4. Review the draft in Telegram
5. Tap **✅ Publish** or send `/approve`
6. Check your Threads profile — post should appear within seconds
7. Run `/status` to confirm it's logged

---

## Files under `data/`

| File | Purpose |
|---|---|
| `data/bot-state.json` | Paused flag + current pending draft |
| `data/post-log.json` | Full history of all generated posts (published / rejected / failed) |
| `data/post-cache.json` | Temporary cache for retry if Threads API fails mid-publish |
| `data/textStyle.txt` | Optional: extra voice/persona context fed to Gemini |

All files are created automatically on first run. Mount `./data` as a Docker volume to persist across restarts.

---

## Scheduling

Default: one post per day at ~9:00 AM ± 30 minutes (in your `TZ`).

To change timing or enable a second daily post, edit `src/config/constants.ts`:

```typescript
export const SCHEDULE_CONFIG = {
  morningHour: 9,        // center hour for morning slot
  eveningHour: 18,       // center hour for evening slot (used if twoPostsPerDay: true)
  variationMinutes: 30,  // ±N minute random variation
  twoPostsPerDay: false, // set to true for morning + evening posts
} as const;
```

Set `TZ` in `.env` to control which timezone the schedule runs in.

---

## Run modes

| Command | Behavior |
|---|---|
| `bun start` | Scheduler + Telegram polling (normal mode) |
| `bun run once` | Generate + publish once, then exit |
| `bun run bot` | Telegram polling only, no scheduler |
| `bun dev` | Watch mode — auto-reload on file changes |
| `docker compose up` | Same as `bun start`, inside Docker |

---

## Stop / pause / resume

```bash
# Pause scheduled posts without stopping (bot stays alive)
# In Telegram: /pause

# Resume
# In Telegram: /resume

# Stop the container
docker compose down

# Stop and wipe all state (fresh start)
docker compose down && rm -rf data/
```
