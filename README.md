# Content Buddy

A WhatsApp-first content companion for founders. It checks in on a schedule,
brainstorms ideas, writes posts and scripts in the founder's voice, keeps a
per-founder brand + content library, cuts raw footage into captioned vertical
videos (Claude plans the edit, ffmpeg renders), and runs live voice ideation
calls, either by ringing the founder (when it decides a call would help) or via a LiveKit web link sent over WhatsApp.

## Architecture

```
WhatsApp Cloud API ──webhook──▶ web (Express)  ──BullMQ──▶ worker
                                 │  /whatsapp/webhook        ├─ wa-inbound   dedupe → founder → media → store
                                 │  /upload/:token           ├─ agent-turn   Claude tool runner (debounced per founder)
                                 │  /call/:token             ├─ video        transcribe → plan (Claude) → render (ffmpeg) → preview
                                 │                           ├─ checkins     15-min scheduler → compose (Claude) → text/template
                                 │                           ├─ voice-dial   booked call → ring founder (phone via SIP, or WhatsApp)
                                 ▼                           └─ voice-post   call transcript → recap + ideas → WhatsApp
                              Neon Postgres (Drizzle)  ·  Redis  ·  Cloudflare R2
LiveKit Cloud ◀──dispatch── voice agent process (Deepgram STT → Claude → ElevenLabs TTS)
```

Three processes from one codebase: `src/server.ts`, `src/worker.ts`, `src/voice/agent.ts`.
The public landing page is a separate Next.js app in [`site/`](site/README.md).

| Area                                      | Where                                                       |
| ----------------------------------------- | ----------------------------------------------------------- |
| WhatsApp client (adapted from vetpal)     | `src/whatsapp/graph-client.ts`, `signature.ts`, `window.ts` |
| Inbound parsing / handling                | `src/whatsapp/webhook-parse.ts`, `inbound.ts`               |
| Outbound + 24h window + templates         | `src/whatsapp/outbound.ts`, `templates.ts`                  |
| Agent (prompt, tools, history, turn loop) | `src/agent/*`                                               |
| Brand + content store                     | `src/founders/repository.ts`, `src/content/repository.ts`   |
| Style learning (creator posts → playbook) | `src/style/*`                                               |
| Video pipeline                            | `src/video/{plan,captions,render,pipeline}.ts`              |
| Check-ins                                 | `src/checkins/*`                                            |
| Voice calls                               | `src/voice/*`, `public/call.html`                           |
| Schema                                    | `src/db/schema/*` → `drizzle/`                              |

### Notable design choices

- **Single business number**; founders are identified by WhatsApp id and are
  invite-only (`npm run founder:invite` or `FOUNDER_ALLOWLIST`), unless `OPEN_SIGNUP=true`, which lets
  anyone who messages the number (e.g. from the landing-page button) start onboarding.
- **Webhook acks fast**: events are deduped in `wa_webhook_events` and processed
  in the worker. Bursts of messages are folded into one agent turn (6s debounce).
- **Agent** uses the Anthropic Messages API tool runner with `claude-sonnet-5-5`
  (adaptive thinking, `low` effort for chat), server-side refusal fallbacks,
  a frozen cached system prompt, and per-turn context sent as a turn-scoped
  `role: "system"` message so the history prefix stays cacheable. History is
  append-only and rotates into a new summarized segment after 48h idle or 160 messages.
- **Style playbook**: founders send posts from creators they admire (pasted text, or
  a LinkedIn link fetched best-effort). A debounced `style` job distills them into a
  playbook of techniques (hooks, structure, formatting, CTAs) that is injected into
  every turn's context; the agent borrows technique but never creators' sentences.
- **Captions without libass**: caption/hook frames are rendered to transparent
  PNGs (sharp) and overlaid as one concat stream, so any ffmpeg build works.
- **Buddy calls you**: once the founder opts in, the agent books calls itself
  (`call_founder`, now or later) and a `voice-dial` job rings them, either as a phone call
  through a LiveKit SIP trunk or as a WhatsApp call through LiveKit's WhatsApp connector,
  with the same voice agent answering. Guardrails live in `src/voice/call-guard.ts` (09:00-20:00
  local, 2 calls/24h, pause after 2 missed in a row). A skipped or missed call falls back to a link.
- **WhatsApp media limits**: raw footage >16 MB goes through an upload link;
  renders are delivered as a <15 MB 720p preview plus a full-quality download link on approval.

## Local development

```bash
cp .env.example .env              # .env overrides shell vars outside production
docker compose -p content-buddy up -d   # Postgres :55433, Redis :56380
npm install
npm run db:migrate
npm run dev                       # web + worker
npm run voice:dev                 # optional: LiveKit voice agent
```

Without `WHATSAPP_ACCESS_TOKEN` outbound messages are logged (dry run) instead of
sent. Without S3/R2 credentials media is stored under `WORK_DIR/storage` and
served via signed `/files` URLs. To exercise the S3 driver locally, run
`docker compose -p content-buddy --profile s3 up -d` (RustFS on :59000) and set
the `S3_*` vars as described in `.env.example`.

To test against WhatsApp: expose port 3000 (e.g. `ngrok http 3000`), set
`PUBLIC_BASE_URL`, and configure the webhook in the Meta app to
`<url>/whatsapp/webhook` with `WHATSAPP_WEBHOOK_VERIFY_TOKEN`, subscribed to
`messages`. Submit the templates in `docs/whatsapp-templates.md`.

Useful scripts:

- `npm run founder:invite -- +4915112345678 "Jane"`
- `npm run checkin:once -- <founderId> [daily|weekly]`
- `npm test`, `npm run typecheck`, `npm run lint`

## Deploy (Render + Neon + R2)

`render.yaml` defines the web service, the worker (CPU for ffmpeg) and the voice
agent, all from the same Docker image (ffmpeg + fonts included). Migrations run
as the web pre-deploy step (`node dist/db/migrate.js`).

**Neon (Postgres).** Create a project and set `DATABASE_URL` to the **pooled**
connection string (host contains `-pooler`, `?sslmode=require`) and
`DATABASE_URL_UNPOOLED` to the **direct** one. The app uses the pooler; migrations
use the direct connection. A Neon branch per environment (dev/staging) works well.

**Cloudflare R2 (media).** Create a private bucket and an R2 API token with
Object Read & Write on it. Set `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`,
`S3_REGION=auto`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. The
upload page PUTs files straight to R2, so add a CORS rule on the bucket:

```json
[
  {
    "AllowedOrigins": ["https://<your PUBLIC_BASE_URL host>"],
    "AllowedMethods": ["PUT", "GET"],
    "AllowedHeaders": ["content-type"],
    "MaxAgeSeconds": 3600
  }
]
```

Download links are presigned and valid for at most 7 days (SigV4 limit).

**Redis.** Upstash (`maxmemory-policy noeviction`). **Voice.** LiveKit Cloud.

**Buddy calls (optional).** Buddy rings founders as a normal phone call to their
WhatsApp number (`CALL_CHANNEL=phone`, the default):

1. At a SIP provider (Twilio Elastic SIP Trunking, Telnyx, …), buy a number and create a
   SIP trunk with credential auth. Note its termination address, number, username and password.
2. Create the LiveKit outbound trunk: `SIP_ADDRESS=… SIP_NUMBER=+49… SIP_USERNAME=… SIP_PASSWORD=… npm run sip:create-trunk`.
3. `fly secrets set CALLING_ENABLED=true CALL_CHANNEL=phone LIVEKIT_SIP_TRUNK_ID=ST_…`.

Founders opt in once by tapping "Yes, call me" (`request_call_permission`).

`CALL_CHANNEL=whatsapp` rings inside WhatsApp instead (LiveKit's WhatsApp connector, no SIP
trunk). Meta only allows that for numbers with a messaging limit of 2,000+/day. Enable calling on
the number (`POST /{phone-number-id}/settings` with `{"calling":{"status":"ENABLED"}}`) and
subscribe the webhook to the **`calls`** field.
