import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { anthropic } from '../agent/client.js';
import { env } from '../env.js';
import { updateBrandProfile } from '../founders/repository.js';
import { listStyleExamples, type StyleExample } from './repository.js';
import { stylePlaybookSchema, type StylePlaybook } from './types.js';

export { stylePlaybookSchema, type StylePlaybook } from './types.js';

const MAX_EXAMPLES = 80;
const MAX_BODY_CHARS = 3000;

const DISTILL_INSTRUCTIONS = `You analyse social media posts written by creators a founder admires, and distill the writing techniques that make them work into a style playbook the founder's ghostwriter will follow.

Rules:
- Describe technique, not topic. "Opens with a one-line contrarian claim, then a blank line" is useful; "talks about hiring" is not.
- Rank patterns that recur across several creators above one creator's quirks. Put individual quirks in "creators".
- Be concrete and actionable: each bullet should be something a writer can apply to a new post. Include rough numbers where they help (line length, post length, number of list items).
- Do not quote sentences or distinctive phrases from the posts. Paraphrase the technique.
- 3-6 bullets per list. Keep each bullet under 25 words.
- Write the playbook in English, regardless of the posts' language.`;

export function buildDistillPrompt(examples: StyleExample[]): string {
  const posts = examples
    .map((e, i) => {
      const body =
        e.body.length > MAX_BODY_CHARS ? `${e.body.slice(0, MAX_BODY_CHARS)}\n[...]` : e.body;
      return `<post n="${i + 1}" creator="${e.creator.replace(/"/g, "'")}" platform="${e.platform}">\n${body}\n</post>`;
    })
    .join('\n\n');
  const creators = new Set(examples.map((e) => e.creator.toLowerCase())).size;
  return `${examples.length} posts from ${creators} creators:\n\n${posts}\n\nProduce the style playbook.`;
}

/** Re-distill the founder's style playbook from all saved examples and store it. */
export async function distillPlaybook(
  founderId: string,
): Promise<{ playbook: StylePlaybook; posts: number; creators: number } | null> {
  const examples = await listStyleExamples(founderId, { limit: MAX_EXAMPLES });
  if (examples.length === 0) {
    await updateBrandProfile(founderId, {
      stylePlaybook: null,
      stylePlaybookAt: null,
      stylePlaybookExampleCount: 0,
    });
    return null;
  }

  const res = await anthropic().beta.messages.parse({
    model: env.AGENT_MODEL,
    max_tokens: 16000,
    thinking: { type: 'adaptive' },
    output_config: { effort: 'high', format: betaZodOutputFormat(stylePlaybookSchema) },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: DISTILL_INSTRUCTIONS,
    // Oldest first reads more naturally; listStyleExamples returns newest first.
    messages: [{ role: 'user', content: buildDistillPrompt([...examples].reverse()) }],
  });
  const playbook = res.parsed_output;
  if (!playbook) throw new Error(`style distill failed (stop_reason=${res.stop_reason})`);

  await updateBrandProfile(founderId, {
    stylePlaybook: playbook,
    stylePlaybookAt: new Date(),
    stylePlaybookExampleCount: examples.length,
  });
  const creators = new Set(examples.map((e) => e.creator.toLowerCase())).size;
  return { playbook, posts: examples.length, creators };
}

const bullets = (label: string, items: string[]) =>
  items.length ? `${label}:\n${items.map((i) => `- ${i}`).join('\n')}` : null;

/** Compact text form of the playbook for prompts. */
export function formatPlaybook(p: StylePlaybook): string {
  return [
    p.summary,
    bullets('Hooks', p.hooks),
    bullets('Structure', p.structure),
    bullets('Formatting', p.formatting),
    bullets('Language', p.language),
    bullets('Endings / CTAs', p.ctas),
    bullets('Avoid', p.avoid),
    p.creators.length
      ? `Creator signatures (use only when asked to write "like" one of them):\n${p.creators
          .map((c) => `- ${c.name}: ${c.signature}`)
          .join('\n')}`
      : null,
  ]
    .filter(Boolean)
    .join('\n\n');
}

/** Short WhatsApp note after a playbook refresh. */
export function playbookUpdateMessage(p: StylePlaybook, posts: number, creators: number): string {
  const top = [p.hooks[0], p.structure[0], p.formatting[0]].filter(Boolean);
  return [
    `*Style playbook updated* from ${posts} post${posts === 1 ? '' : 's'} by ${creators} creator${creators === 1 ? '' : 's'}.`,
    top.length
      ? `Top patterns I'll use in your drafts:\n${top.map((t) => `- ${t}`).join('\n')}`
      : null,
  ]
    .filter(Boolean)
    .join('\n\n');
}
