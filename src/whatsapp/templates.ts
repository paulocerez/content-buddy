/**
 * Message templates used outside the 24h window. Each must be created and
 * approved in Meta Business Manager with exactly this name and body variables
 * (see docs/whatsapp-templates.md).
 */
export interface TemplateSpec {
  name: string;
  category: 'UTILITY' | 'MARKETING';
  /** Body text as submitted to Meta (positional variables). */
  body: string;
  /** Optional quick-reply buttons defined on the template. */
  quickReplies?: string[];
}

export const TEMPLATES = {
  checkinDaily: {
    name: 'checkin_daily',
    category: 'UTILITY',
    body: "Hey {{1}}, your content check-in is here: {{2}} Reply when you're ready.",
    quickReplies: ["Let's go", 'Not today'],
  },
  checkinWeekly: {
    name: 'checkin_weekly',
    category: 'UTILITY',
    body: 'Hey {{1}}, time to plan this week’s content. {{2}} Pick an option below.',
    quickReplies: ['Plan by chat', 'Call me'],
  },
  videoReady: {
    name: 'video_ready',
    category: 'UTILITY',
    body: 'Hey {{1}}, your edited video "{{2}}" is ready. Reply to see it.',
    quickReplies: ['Show me'],
  },
  callSummary: {
    name: 'call_summary',
    category: 'UTILITY',
    body: 'Thanks for the ideation call, {{1}}! Summary: {{2}} Reply to keep going.',
  },
} satisfies Record<string, TemplateSpec>;

export type TemplateKey = keyof typeof TEMPLATES;

/** Template variables can't contain newlines/tabs or >4 consecutive spaces. */
export function sanitizeTemplateParam(value: string, max = 900): string {
  return value
    .replace(/[\n\t]+/g, ' ')
    .replace(/ {4,}/g, '   ')
    .trim()
    .slice(0, max);
}

export function bodyComponents(params: string[]) {
  return [
    {
      type: 'body',
      parameters: params.map((p) => ({ type: 'text', text: sanitizeTemplateParam(p) || '-' })),
    },
  ];
}
