/**
 * LiveKit Agents worker for voice ideation calls. Runs as its own process:
 *   npm run voice:dev     (dev, connects to LIVEKIT_URL)
 *   npm run start:voice   (production)
 * The web app dispatches this agent (by name) into the call room with the
 * voice session id in the dispatch metadata.
 */
import { fileURLToPath } from 'node:url';
import {
  type JobContext,
  type JobProcess,
  ServerOptions,
  cli,
  defineAgent,
  llm,
  voice,
} from '@livekit/agents';
import * as anthropic from '@livekit/agents-plugin-anthropic';
import * as deepgram from '@livekit/agents-plugin-deepgram';
import * as elevenlabs from '@livekit/agents-plugin-elevenlabs';
import * as silero from '@livekit/agents-plugin-silero';
import { z } from 'zod';
import { createIdea, listIdeas } from '../content/repository.js';
import type { TranscriptTurn } from '../db/schema/voice.js';
import { env } from '../env.js';
import { getBrandProfile, getFounder, listMemories } from '../founders/repository.js';
import { errMsg, logger } from '../logger.js';
import { enqueue, QUEUE } from '../queues/index.js';
import { voiceInstructions } from './prompt.js';
import { startReadinessHeartbeat } from './machine.js';
import { getVoiceSession, hasRecentVoiceActivity, updateVoiceSession } from './sessions.js';

export default defineAgent({
  prewarm: async (proc: JobProcess) => {
    proc.userData.vad = await silero.VAD.load();
  },
  entry: async (ctx: JobContext) => {
    const { voiceSessionId } = JSON.parse(ctx.job.metadata || '{}') as { voiceSessionId?: string };
    const vs = voiceSessionId ? await getVoiceSession(voiceSessionId) : undefined;
    if (!vs) {
      logger.warn({ metadata: ctx.job.metadata }, '[voice] unknown voice session, leaving');
      return;
    }
    const founder = await getFounder(vs.founderId);
    if (!founder) return;

    const [brand, ideas, memories] = await Promise.all([
      getBrandProfile(founder.id),
      listIdeas(founder.id, { limit: 15 }),
      listMemories(founder.id, 15),
    ]);

    const transcript: TranscriptTurn[] = [];
    const ideaIds: string[] = [];

    const saveIdea = llm.tool({
      name: 'save_idea',
      description: 'Save a content idea that came up in the call to the founder’s library.',
      parameters: z.object({
        title: z.string().describe('short working title'),
        hook: z.string().nullable().describe('opening line, or null'),
        angle: z.string().nullable().describe('the specific story / point of view, or null'),
        format: z
          .string()
          .nullable()
          .describe('e.g. talking-head video, text post, carousel; or null'),
      }),
      execute: async ({ title, hook, angle, format }) => {
        const idea = await createIdea({
          founderId: founder.id,
          title,
          hook,
          angle,
          format,
          source: 'call',
        });
        ideaIds.push(idea.id);
        return 'Saved.';
      },
    });

    const agent = new voice.Agent({
      instructions: voiceInstructions({
        founder,
        brand,
        ideas,
        memories: memories.map((m) => m.text),
        topic: vs.topic,
      }),
      tools: [saveIdea],
    });

    const session = new voice.AgentSession({
      vad: ctx.proc.userData.vad as Awaited<ReturnType<typeof silero.VAD.load>>,
      stt: new deepgram.STT({
        model: 'nova-3',
        language: founder.language === 'en' ? 'en' : 'multi',
      }),
      llm: new anthropic.LLM({ model: env.VOICE_LLM_MODEL, maxTokens: 1024 }),
      tts: new elevenlabs.TTS({
        apiKey: env.ELEVENLABS_API_KEY,
        model: env.ELEVENLABS_MODEL,
        ...(env.ELEVENLABS_VOICE_ID ? { voiceId: env.ELEVENLABS_VOICE_ID } : {}),
      }),
      ttsTextTransforms: ['filter_markdown', 'filter_emoji'],
    });

    session.on(voice.AgentSessionEventTypes.ConversationItemAdded, (ev) => {
      const item = ev.item;
      if (item.type !== 'message') return;
      const text = item.textContent?.trim();
      if (!text || (item.role !== 'user' && item.role !== 'assistant')) return;
      transcript.push({
        role: item.role === 'user' ? 'founder' : 'agent',
        text,
        at: new Date().toISOString(),
      });
    });

    ctx.addShutdownCallback(async () => {
      try {
        await updateVoiceSession(vs.id, { endedAt: new Date(), transcript, ideaIds });
        await enqueue(
          QUEUE.voicePost,
          'summarize',
          { voiceSessionId: vs.id },
          { jobId: `voice-${vs.id}`, attempts: 3 },
        );
      } catch (error) {
        logger.error({ err: errMsg(error) }, '[voice] failed to persist call');
      }
    });

    await ctx.connect();
    // WhatsApp calls dispatch the agent while the founder's phone is still ringing:
    // wait for them to pick up so the greeting isn't lost. Give up if nobody joins.
    const joined = await Promise.race([
      ctx.waitForParticipant(`founder-${founder.id}`).then(() => true),
      new Promise<false>((r) => setTimeout(() => r(false), FOUNDER_JOIN_TIMEOUT_MS)),
    ]);
    if (!joined) {
      logger.info({ voiceSessionId: vs.id }, '[voice] founder never joined, leaving');
      ctx.shutdown('founder never joined');
      return;
    }
    await session.start({ agent, room: ctx.room });
    session.generateReply({
      instructions: `Greet ${founder.name ?? 'the founder'} warmly by name in one short sentence and ask an opening question to start brainstorming${vs.topic ? ` about: ${vs.topic}` : ''}.`,
    });
  },
});

/** How long the agent waits in the room for the founder (covers WhatsApp ringing). */
const FOUNDER_JOIN_TIMEOUT_MS = 3 * 60_000;

/** Stop the (on-demand) voice machine after this long without calls or new call links. */
const VOICE_IDLE_SHUTDOWN_MS = 10 * 60_000;

function scheduleIdleShutdown(stopHeartbeat: () => void) {
  const startedAt = Date.now();
  const timer = setInterval(async () => {
    if (Date.now() - startedAt < VOICE_IDLE_SHUTDOWN_MS) return;
    try {
      if (await hasRecentVoiceActivity(VOICE_IDLE_SHUTDOWN_MS)) return;
    } catch (error) {
      logger.warn({ err: errMsg(error) }, '[voice] idle check failed');
      return;
    }
    logger.info('[voice] idle, shutting down (machine will stop until the next call)');
    clearInterval(timer);
    stopHeartbeat();
    // Exit 0 so Fly's on-failure restart policy leaves the machine stopped.
    setTimeout(() => process.exit(0), 1_000);
  }, 60_000);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  // Give the worker a moment to register with LiveKit before advertising readiness.
  setTimeout(() => {
    const stopHeartbeat = startReadinessHeartbeat();
    if (env.NODE_ENV === 'production') scheduleIdleShutdown(stopHeartbeat);
  }, 5_000);
  cli.runApp(
    new ServerOptions({ agent: fileURLToPath(import.meta.url), agentName: env.LIVEKIT_AGENT_NAME }),
  );
}
