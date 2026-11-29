import { NextResponse } from 'next/server';
import { z } from 'zod';

const Body = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  source: z.string().max(40).optional(),
  // Honeypot: must be empty.
  company: z.string().max(0).optional().nullable(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    const honeypot = parsed.error.issues.some((i) => i.path[0] === 'company');
    // Pretend success to bots so they don't retry.
    if (honeypot) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: 'That email doesn’t look quite right.' }, { status: 400 });
  }

  const { email, source } = parsed.data;
  const apiKey = process.env.RESEND_API_KEY;
  const segmentId = process.env.RESEND_SEGMENT_ID;

  if (!apiKey || !segmentId) {
    console.info('[waitlist] dry run (no RESEND_API_KEY / RESEND_SEGMENT_ID)', { email, source });
    return NextResponse.json({ ok: true });
  }

  const res = await fetch('https://api.resend.com/contacts', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, unsubscribed: false, segments: [{ id: segmentId }] }),
  });

  // Already on the list counts as success.
  if (!res.ok && res.status !== 409) {
    console.error('[waitlist] resend error', res.status, await res.text().catch(() => ''));
    return NextResponse.json({ error: 'Couldn’t save that right now. Try again in a sec?' }, { status: 502 });
  }
  return NextResponse.json({ ok: true });
}
