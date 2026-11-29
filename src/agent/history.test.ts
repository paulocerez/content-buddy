import type { BetaMessageParam } from '@anthropic-ai/sdk/resources/beta/messages/messages';
import { describe, expect, it } from 'vitest';
import { sanitizeMessages } from './history.js';

describe('sanitizeMessages', () => {
  it('drops a whitespace-only assistant reply (the "kept empty after a tool" case)', () => {
    const history: BetaMessageParam[] = [
      { role: 'user', content: [{ type: 'text', text: 'can we have a quick call?' }] },
      {
        role: 'assistant',
        content: [{ type: 'tool_use', id: 't1', name: 'start_ideation_call', input: {} }],
      },
      { role: 'user', content: [{ type: 'tool_result', tool_use_id: 't1', content: 'sent' }] },
      { role: 'assistant', content: [{ type: 'text', text: ' ' }] },
    ];
    const out = sanitizeMessages(history);
    expect(out).toHaveLength(3);
    expect(out.at(-1)!.role).toBe('user');
  });

  it('keeps tool calls but strips empty text next to them', () => {
    const out = sanitizeMessages([
      {
        role: 'assistant',
        content: [
          { type: 'text', text: '\n' },
          { type: 'tool_use', id: 't1', name: 'save_idea', input: {} },
        ],
      },
    ]);
    expect(out[0]!.content).toEqual([{ type: 'tool_use', id: 't1', name: 'save_idea', input: {} }]);
  });

  it('drops messages left with only thinking, and empty string content', () => {
    const out = sanitizeMessages([
      {
        role: 'assistant',
        content: [
          { type: 'thinking', thinking: 'hmm', signature: 'sig' },
          { type: 'text', text: '  ' },
        ],
      },
      { role: 'user', content: '   ' },
      { role: 'user', content: 'hi' },
    ]);
    expect(out).toEqual([{ role: 'user', content: 'hi' }]);
  });

  it('returns untouched messages as-is', () => {
    const m: BetaMessageParam = { role: 'assistant', content: [{ type: 'text', text: 'Hey!' }] };
    expect(sanitizeMessages([m])[0]).toBe(m);
  });
});
