/** The looping conversation shown on the landing page. */

export type Msg =
  | { id: string; from: 'me'; kind: 'voice'; seconds: number }
  | { id: string; from: 'me'; kind: 'clip'; name: string; length: string }
  | { id: string; from: 'me' | 'buddy'; kind: 'text'; text: string }
  | { id: string; from: 'buddy'; kind: 'post'; intro: string; hook: string; body: string }
  | { id: string; from: 'buddy'; kind: 'reel'; intro: string; hook: string; caption: string; buttons: string[] };

export const loop: Msg[] = [
  { id: 'a', from: 'me', kind: 'voice', seconds: 42 },
  {
    id: 'b',
    from: 'buddy',
    kind: 'post',
    intro: 'that client story is gold. here’s a post:',
    hook: 'a client cried at her logo reveal last week.',
    body: 'not because of the final logo. because of sketch #4, the one i almost deleted. show people the messy middle.',
  },
  { id: 'c', from: 'me', kind: 'clip', name: 'raw-take-3.mov', length: '2:14' },
  {
    id: 'd',
    from: 'buddy',
    kind: 'reel',
    intro: 'cut to 27s, hook first, captions on.',
    hook: 'i almost binned this sketch',
    caption: 'then she cried.',
    buttons: ['approve', 'punchier'],
  },
  { id: 'e', from: 'me', kind: 'text', text: 'approve. posting it now' },
];

/** Words cycled in the headline: "ramble in. ___ out." */
export const outputs = ['post', 'reel', 'thread', 'script', 'caption'];

export const ticker = [
  'voice notes → posts',
  'raw clips → reels',
  'rambles → threads',
  'ideas → scripts',
  'check-ins on your schedule',
  'lives in whatsapp',
  'only sees what you send it',
  'free during the beta',
];
