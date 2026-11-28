import Anthropic from '@anthropic-ai/sdk';
import type { AnthropicBeta } from '@anthropic-ai/sdk/resources/beta/beta';
import { env } from '../env.js';

let client: Anthropic | null = null;
export function anthropic(): Anthropic {
  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  return client;
}

/**
 * Betas used on every agent request:
 * - server-side refusal fallback (`fallbacks: "default"`)
 * - turn-scoped system messages (`clear_at: "next_user_message"`) for per-turn context
 */
export const AGENT_BETAS: AnthropicBeta[] = [
  'server-side-fallback-2026-07-01',
  'mid-conversation-system-clear-at-2026-08-21',
];
