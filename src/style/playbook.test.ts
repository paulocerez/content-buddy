import { describe, expect, it } from 'vitest';
import { buildDistillPrompt, formatPlaybook, playbookUpdateMessage } from './playbook.js';
import type { StylePlaybook } from './types.js';

export const samplePlaybook: StylePlaybook = {
  summary: 'Punchy, personal, contrarian.',
  hooks: ['One-line contrarian claim', 'Specific number in line one'],
  structure: ['Story, lesson, takeaway'],
  formatting: ['One sentence per line'],
  language: ['Second person, short words'],
  ctas: ['Close with a question'],
  avoid: ['Hashtag walls'],
  creators: [{ name: 'Jane', signature: 'Ends with a P.S.' }],
};

describe('formatPlaybook', () => {
  it('renders every section and the creator signatures', () => {
    const text = formatPlaybook(samplePlaybook);
    expect(text).toContain('Punchy, personal, contrarian.');
    expect(text).toContain('Hooks:\n- One-line contrarian claim\n- Specific number in line one');
    expect(text).toContain('Avoid:\n- Hashtag walls');
    expect(text).toContain('- Jane: Ends with a P.S.');
  });

  it('omits empty sections', () => {
    const text = formatPlaybook({ ...samplePlaybook, ctas: [], creators: [] });
    expect(text).not.toContain('Endings / CTAs');
    expect(text).not.toContain('Creator signatures');
  });
});

describe('playbookUpdateMessage', () => {
  it('summarises counts and top patterns', () => {
    expect(playbookUpdateMessage(samplePlaybook, 1, 1)).toBe(
      "*Style playbook updated* from 1 post by 1 creator.\n\nTop patterns I'll use in your drafts:\n- One-line contrarian claim\n- Story, lesson, takeaway\n- One sentence per line",
    );
  });
});

describe('buildDistillPrompt', () => {
  it('tags posts with creator and counts distinct creators case-insensitively', () => {
    const ex = (creator: string, body: string) =>
      ({ creator, body, platform: 'linkedin' }) as never;
    const prompt = buildDistillPrompt([
      ex('Jane', 'a'),
      ex('jane', 'b'),
      ex('Bo "B"', 'x'.repeat(4000)),
    ]);
    expect(prompt.startsWith('3 posts from 2 creators')).toBe(true);
    expect(prompt).toContain(`<post n="3" creator="Bo 'B'" platform="linkedin">`);
    expect(prompt).toContain('[...]');
  });
});
