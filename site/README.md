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

- **Copy & demo content** lives in `lib/demo-content.ts` (hero conversation, showcase scenes, week, personas, FAQ).
- **Sections** are in `components/` (one file per section; interactive demo scenes in `components/scenes.tsx`).
- **Design tokens** (colours, tints, Geist fonts, soft shadows, `card` utility) are in `app/globals.css`.
- **Waitlist**: `POST /api/waitlist` (`app/api/waitlist/route.ts`). With `RESEND_API_KEY` and
  `RESEND_SEGMENT_ID` set it adds the email as a Resend contact in that segment; otherwise it only logs (dry run).
  A hidden honeypot field silently drops bots.
- Set `NEXT_PUBLIC_SITE_URL` in production for OG/sitemap URLs. See `.env.example`.

Deploy on Vercel with the project root directory set to `site/`.

Note: `build`/`start` force `NODE_ENV=production`, because a shell-level `NODE_ENV=development` breaks `next build`.
