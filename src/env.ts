import './load-env.js';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.string().default('info'),
  /** Public base URL of the web service, used for call links. */
  PUBLIC_BASE_URL: z.string().url().default('http://localhost:3000'),

  /** Neon: use the pooled connection string (host contains "-pooler"). */
  DATABASE_URL: z.string().default('postgres://postgres:postgres@localhost:55433/content_buddy'),
  /** Neon: direct (unpooled) connection string, used for migrations. Falls back to DATABASE_URL. */
  DATABASE_URL_UNPOOLED: z.string().optional(),
  REDIS_URL: z.string().default('redis://localhost:56380'),

  // WhatsApp Cloud API (single business number)
  META_APP_SECRET: z.string().optional(),
  META_GRAPH_API_VERSION: z.string().default('v23.0'),
  WHATSAPP_PHONE_NUMBER_ID: z.string().default(''),
  WHATSAPP_ACCESS_TOKEN: z.string().default(''),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().default(''),
  WHATSAPP_TEMPLATE_LANGUAGE: z.string().default('en'),
  /** Comma-separated E.164 digits (no +) allowed to self-onboard. Empty = invite-only via DB. */
  FOUNDER_ALLOWLIST: z.string().default(''),
  /** When true, any number that messages the business number starts onboarding (public signup). */
  OPEN_SIGNUP: z
    .string()
    .default('false')
    .transform((v) => ['1', 'true', 'yes', 'on'].includes(v.trim().toLowerCase())),
  /** Alert the founder whose chat produces this many free-tier messages in a month (Meta: 1,000 free, shared). 0 = off. */
  FREE_TIER_ALERT_THRESHOLD: z.coerce.number().default(950),

  // Anthropic
  ANTHROPIC_API_KEY: z.string().optional(),
  AGENT_MODEL: z.string().default('claude-sonnet-5-5'),
  VIDEO_PLAN_MODEL: z.string().default('claude-sonnet-5-5'),
  VOICE_LLM_MODEL: z.string().default('claude-sonnet-5-5'),
  AGENT_MAX_TURNS_PER_HOUR: z.coerce.number().default(60),

  // Deepgram
  DEEPGRAM_API_KEY: z.string().optional(),

  // Media storage: S3-compatible (Cloudflare R2). Unset = local filesystem.
  S3_ENDPOINT: z.string().optional(), // https://<account-id>.r2.cloudflarestorage.com
  S3_REGION: z.string().default('auto'),
  S3_BUCKET: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),

  // LiveKit
  LIVEKIT_URL: z.string().optional(),
  LIVEKIT_API_KEY: z.string().optional(),
  LIVEKIT_API_SECRET: z.string().optional(),
  LIVEKIT_AGENT_NAME: z.string().default('content-buddy-ideation'),
  /**
   * How Buddy rings founders: 'phone' = normal phone call via a LiveKit outbound SIP trunk
   * (Twilio/Telnyx/…); 'whatsapp' = WhatsApp Business Calling via LiveKit's WhatsApp connector.
   */
  CALL_CHANNEL: z.enum(['phone', 'whatsapp']).default('phone'),
  /** LiveKit outbound SIP trunk id (ST_…), for CALL_CHANNEL=phone. */
  LIVEKIT_SIP_TRUNK_ID: z.string().optional(),
  /** Caller id for phone calls (E.164). Empty = the trunk's number. */
  CALL_FROM_NUMBER: z.string().optional(),
  /** When true, Buddy may ring founders (see CALL_CHANNEL). */
  CALLING_ENABLED: z
    .string()
    .default('false')
    .transform((v) => ['1', 'true', 'yes', 'on'].includes(v.trim().toLowerCase())),
  /** ElevenLabs TTS for voice calls. */
  ELEVENLABS_API_KEY: z.string().optional(),
  /** Empty = the plugin's default voice. Pick one in the ElevenLabs voice library. */
  ELEVENLABS_VOICE_ID: z.string().optional(),
  /** Low-latency multilingual model suited to live calls. */
  ELEVENLABS_MODEL: z.string().default('eleven_flash_v2_5'),

  // Fly: lets the web app start the on-demand voice machine. FLY_APP_NAME is set by Fly.
  FLY_API_TOKEN: z.string().optional(),
  FLY_APP_NAME: z.string().optional(),

  // Binaries
  FFMPEG_PATH: z.string().default('ffmpeg'),
  FFPROBE_PATH: z.string().default('ffprobe'),
  /** Scratch dir for video work. */
  WORK_DIR: z.string().default('/tmp/content-buddy'),
});

export type Env = z.infer<typeof schema>;

export const env: Env = schema.parse(process.env);

export function requireEnv<K extends keyof Env>(key: K): NonNullable<Env[K]> {
  const value = env[key];
  if (value === undefined || value === null || value === '') {
    throw new Error(`Missing required env var ${String(key)}`);
  }
  return value as NonNullable<Env[K]>;
}
