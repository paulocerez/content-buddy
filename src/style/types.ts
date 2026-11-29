import { z } from 'zod';

export const stylePlaybookSchema = z.object({
  summary: z.string().describe('2-3 sentences describing the overall feel of these posts'),
  hooks: z.array(z.string()).describe('how the strongest posts open (first 1-2 lines)'),
  structure: z.array(z.string()).describe('how posts are built: arc, length, sections, endings'),
  formatting: z.array(z.string()).describe('line breaks, whitespace, lists, emojis, symbols'),
  language: z.array(z.string()).describe('sentence length, vocabulary, tone, person, rhythm'),
  ctas: z.array(z.string()).describe('how posts close or invite engagement'),
  avoid: z.array(z.string()).describe('things these creators consistently do NOT do'),
  creators: z
    .array(z.object({ name: z.string(), signature: z.string() }))
    .describe('one line per creator: their most distinctive technique'),
});

export type StylePlaybook = z.infer<typeof stylePlaybookSchema>;
