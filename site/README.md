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

- **Single view, no scrolling.** The whole page is `components/Landing.tsx`: a dotted canvas with draggable demo windows (`components/desk.tsx`), the title and the waitlist form.
- **Window copy** lives in `lib/demo-content.ts`.
- **Design tokens** (colours, Inter, `aqua` buttons, `bg-desk` canvas, window shadow) are in `app/globals.css`.
- **Waitlist**: `POST /api/waitlist` (`app/api/waitlist/route.ts`). With `RESEND_API_KEY` and
  `RESEND_SEGMENT_ID` set it adds the email as a Resend contact in that segment; otherwise it only logs (dry run).
  A hidden honeypot field silently drops bots.
- Set `NEXT_PUBLIC_SITE_URL` in production for OG/sitemap URLs. See `.env.example`.

Deploy on Vercel with the project root directory set to `site/`.

Note: `build`/`start` force `NODE_ENV=production`, because a shell-level `NODE_ENV=development` breaks `next build`.
