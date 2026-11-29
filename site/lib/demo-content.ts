/** Words cycled in the tagline: "ramble in. ___ out." */
export const outputs = ['post', 'reel', 'thread', 'script', 'caption'];

/** Examples shown in the little "in → out" demo under the button. */
export type Example =
  | { id: string; input: { kind: 'voice'; seconds: number }; output: { kind: 'post'; label: string; hook: string; body: string } }
  | { id: string; input: { kind: 'clip'; name: string; length: string }; output: { kind: 'reel'; label: string; hook: string; caption: string } }
  | { id: string; input: { kind: 'text'; text: string }; output: { kind: 'thread'; label: string; lines: string[] } };

export const examples: Example[] = [
  {
    id: 'voice',
    input: { kind: 'voice', seconds: 42 },
    output: {
      kind: 'post',
      label: 'linkedin post',
      hook: 'a client cried at her logo reveal last week.',
      body: 'not because of the final logo. because of sketch #4, the one i almost deleted.',
    },
  },
  {
    id: 'clip',
    input: { kind: 'clip', name: 'raw-take-3.mov', length: '2:14' },
    output: { kind: 'reel', label: 'reel · 27s · captions on', hook: 'i almost binned this sketch', caption: 'then she cried.' },
  },
  {
    id: 'text',
    input: { kind: 'text', text: 'ugh pricing convo with a client again. why does a logo cost that much??' },
    output: {
      kind: 'thread',
      label: 'x thread',
      lines: ['1/ “why does a logo cost that much?” i get asked weekly. here’s the real breakdown.', '2/ the logo is 10% of the work. the thinking is the other 90%.'],
    },
  },
];
