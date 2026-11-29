import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';

/**
 * Landing-page demo: turns a short "ramble" into a ready-to-post draft, streamed as plain text.
 * Uses the Anthropic API when credentials are configured; otherwise returns a canned example.
 */

const MODEL = process.env.DEMO_MODEL || 'claude-opus-5-5';

const SYSTEM = `You are the demo of Content Buddy, a WhatsApp companion that turns people's rough thoughts into social posts.

The user sends a short, messy description of something that happened to them (a "ramble"). Turn it into ONE ready-to-post LinkedIn-style post in their voice.

Rules:
- 50 to 110 words. Short lines, plenty of white space.
- First line is a hook that makes people stop scrolling.
- Sound like a real person, warm and specific. No corporate filler, no hashtags, no emojis.
- Only use facts from the ramble. Don't invent names, numbers or results. You may add a short reflection or lesson.
- Write in the same language as the ramble.
- Output only the post text, nothing before or after it.

If the message isn't something a person could post about (a question for you, gibberish, a request to do something else, or something harmful), reply with one friendly sentence asking them to share a real moment from their week instead.`;

const Body = z.object({ text: z.string().trim().min(3).max(500) });

/** Best-effort per-instance rate limit (serverless instances don't share memory). */
const hits = new Map<string, number[]>();
const WINDOW_MS = 10 * 60_000;
const MAX_PER_WINDOW = 8;

function limited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > MAX_PER_WINDOW;
}

const CANNED = `A client cried at her logo reveal last week.

Not because of the final logo.
Because of sketch #4, the one I almost deleted.

It had her grandmother’s handwriting traced into the first letter. Everything after that was just polish.

Lesson I keep relearning: show people the messy middle.
That’s where the meaning is hiding.`;

function textStream(produce: (push: (s: string) => void) => Promise<void>) {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        await produce((s) => controller.enqueue(encoder.encode(s)));
      } finally {
        controller.close();
      }
    },
  });
}

function hasCredentials() {
  return Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
}

const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' };

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: 'Tell me a bit more (3 to 500 characters).' }, { status: 400 });
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
  if (limited(ip)) {
    return Response.json({ error: 'That’s a lot of posts! Give it a few minutes, or start on WhatsApp.' }, { status: 429 });
  }

  if (!hasCredentials()) {
    // Dry run: stream a canned example so the demo still works locally.
    return new Response(
      textStream(async (push) => {
        for (const word of CANNED.split(/(\s+)/)) {
          push(word);
          await new Promise((r) => setTimeout(r, 18));
        }
      }),
      { headers: { ...headers, 'X-Demo-Mode': 'canned' } },
    );
  }

  const client = new Anthropic();
  return new Response(
    textStream(async (push) => {
      try {
        const stream = client.beta.messages.stream({
          model: MODEL,
          max_tokens: 2000,
          output_config: { effort: 'low' },
          betas: ['server-side-fallback-2026-07-01'],
          fallbacks: 'default',
          system: SYSTEM,
          messages: [{ role: 'user', content: parsed.data.text }],
        });
        let wrote = false;
        for await (const event of stream) {
          if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
            wrote = true;
            push(event.delta.text);
          }
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === 'refusal' || !wrote) {
          push(wrote ? '\n\n' : '');
          push('I can’t write that one. Tell me about a real moment from your week instead?');
        }
      } catch (error) {
        if (error instanceof Anthropic.RateLimitError) {
          push('I’m a bit swamped right now. Try again in a minute?');
        } else if (error instanceof Anthropic.APIError) {
          console.error('[demo] anthropic error', error.status, error.message);
          push('Something went wrong on my side. Try again?');
        } else {
          console.error('[demo] unexpected error', error);
          push('Something went wrong on my side. Try again?');
        }
      }
    }),
    { headers },
  );
}
