import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import { anthropic } from '../agent/client.js';
import { createIdea, listIdeas } from '../content/repository.js';
import { env } from '../env.js';
import { getBrandProfile, getFounder } from '../founders/repository.js';
import { logger } from '../logger.js';
import { sendTextOrTemplate } from '../whatsapp/outbound.js';
import { getVoiceSession, updateVoiceSession } from './sessions.js';

const summarySchema = z.object({
  summary: z.string().describe('2-4 sentence recap of the call, addressed to the founder'),
  short_summary: z.string().describe('one line under 160 characters, no line breaks'),
  extra_ideas: z
    .array(
      z.object({ title: z.string(), hook: z.string().nullable(), angle: z.string().nullable() }),
    )
    .describe('strong ideas from the call that are NOT already in the saved list; empty if none'),
  next_step: z.string().describe('one concrete next step suggestion'),
});

/** After a call: summarize, capture missed ideas, and report back on WhatsApp. */
export async function summarizeVoiceSession(voiceSessionId: string): Promise<void> {
  const vs = await getVoiceSession(voiceSessionId);
  if (!vs || vs.summary) return;
  const founder = await getFounder(vs.founderId);
  if (!founder) return;
  const transcript = vs.transcript ?? [];
  if (transcript.filter((t) => t.role === 'founder').length === 0) {
    await updateVoiceSession(vs.id, { summary: '(no conversation)' });
    return;
  }

  const saved = (await listIdeas(founder.id, { limit: 50 })).filter((i) =>
    vs.ideaIds.includes(i.id),
  );
  const brand = await getBrandProfile(founder.id);
  const hookStyle = brand.stylePlaybook?.hooks.length
    ? `\nWrite any idea hooks in this style: ${brand.stylePlaybook.hooks.slice(0, 3).join(' / ')}\n`
    : '';
  const res = await anthropic().beta.messages.parse({
    model: env.AGENT_MODEL,
    max_tokens: 8000,
    output_config: { effort: 'medium', format: betaZodOutputFormat(summarySchema) },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [
      {
        role: 'user',
        content: `Here is the transcript of a voice ideation call between a founder and Content Buddy, their content companion. Reply in the founder's language (${founder.language}).

${hookStyle}
Ideas already saved during the call:
${saved.map((i) => `- ${i.title}`).join('\n') || '- none'}

<transcript>
${transcript.map((t) => `${t.role === 'founder' ? 'Founder' : 'Buddy'}: ${t.text}`).join('\n')}
</transcript>`,
      },
    ],
  });
  const out = res.parsed_output;
  if (!out) throw new Error(`call summary failed (stop_reason=${res.stop_reason})`);

  const extraIds: string[] = [];
  for (const idea of out.extra_ideas.slice(0, 5)) {
    extraIds.push((await createIdea({ founderId: founder.id, ...idea, source: 'call' })).id);
  }
  const allTitles = [...saved.map((i) => i.title), ...out.extra_ideas.map((i) => i.title)];
  await updateVoiceSession(vs.id, { summary: out.summary, ideaIds: [...vs.ideaIds, ...extraIds] });

  const message = [
    `*Call recap*\n${out.summary}`,
    allTitles.length ? `*Ideas saved*\n${allTitles.map((t) => `- ${t}`).join('\n')}` : null,
    `*Next step*\n${out.next_step}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  const via = await sendTextOrTemplate(founder, message, {
    key: 'callSummary',
    params: [founder.name ?? 'there', out.short_summary],
  });
  logger.info({ founderId: founder.id, via, ideas: allTitles.length }, '[voice] call summary sent');
}
