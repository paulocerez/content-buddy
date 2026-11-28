import { describe, expect, it } from 'vitest';
import { chunkText } from './outbound.js';
import { sanitizeTemplateParam } from './templates.js';

describe('chunkText', () => {
  it('keeps short text intact', () => {
    expect(chunkText('hello')).toEqual(['hello']);
    expect(chunkText('   ')).toEqual([]);
  });
  it('splits long text on paragraph and sentence boundaries under the limit', () => {
    const para = 'This is a sentence. '.repeat(30).trim();
    const text = [para, para, para].join('\n\n');
    const chunks = chunkText(text, 700);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(700);
    expect(chunks.join(' ').replace(/\s+/g, ' ')).toBe(text.replace(/\s+/g, ' '));
  });
});

describe('sanitizeTemplateParam', () => {
  it('removes newlines/tabs and long space runs that Meta rejects', () => {
    expect(sanitizeTemplateParam('a\nb\tc     d')).toBe('a b c   d');
  });
});
