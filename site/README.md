# Content Buddy · landing page

Marketing site for Content Buddy: Next.js (App Router) + Tailwind v4 + Motion.
Independent from the backend in the repo root.

```bash
cd site
npm install
npm run dev        # http://localhost:3100
npm run build && npm start
npm run lint && npm run typecheck
```

- **Single view, no scrolling.** The whole page is `components/Landing.tsx`, drawn as if with a black marker on paper:
  headline, a hand-drawn frame holding the live demo, and the “start on whatsapp” button below it.
- **Hand-drawn shapes** come from `components/sketch.tsx` (rough.js, seeded so shapes are stable): `Sketch` outlines any element
  (`frame` = organic, not-quite-rectangular; `box`, `pill`, `circle`), plus `Scribble`, `Doodle` and `SketchMascot`.
- **Live demo**: `POST /api/demo` (`app/api/demo/route.ts`) streams a post written from the visitor’s ramble using the
  Anthropic API (`ANTHROPIC_API_KEY`; model `DEMO_MODEL`, default `claude-opus-5-5` at low effort, with server-side refusal
  fallback). Input is capped at 500 characters and rate-limited per IP (best effort, in memory). Without a key it streams a
  canned example.
- **Start on WhatsApp**: set `NEXT_PUBLIC_WHATSAPP_NUMBER` (business number, international format) and the button opens
  `wa.me/<number>` with a prefilled “hi buddy!” message. The backend only admits new numbers
  when `OPEN_SIGNUP=true` (see root README). Without the number, the page falls back to the email waitlist.
- **Design tokens** (ink on white, Caveat Brush for headlines, Kalam for text) are in `app/globals.css` and `app/layout.tsx`.
- **Waitlist**: `POST /api/waitlist` (`app/api/waitlist/route.ts`). With `RESEND_API_KEY` and
  `RESEND_SEGMENT_ID` set it adds the email as a Resend contact in that segment; otherwise it only logs (dry run).
  A hidden honeypot field silently drops bots.
- Set `NEXT_PUBLIC_SITE_URL` in production for OG/sitemap URLs. See `.env.example`.

Deploy on Vercel with the project root directory set to `site/`.

Note: `build`/`start` force `NODE_ENV=production`, because a shell-level `NODE_ENV=development` breaks `next build`.
