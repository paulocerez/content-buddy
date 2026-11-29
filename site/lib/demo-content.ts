import {
  AlarmClock,
  Amphora,
  Brain,
  CalendarDays,
  Clapperboard,
  Dumbbell,
  MessagesSquare,
  Mic,
  Moon,
  Palette,
  PenLine,
  Phone,
  Rocket,
  Scissors,
  Video,
} from 'lucide-react';

/**
 * All the copy for the demo scenes lives here so it is easy to tweak.
 * The conversations mirror what the real agent does (check-in templates,
 * quick-reply buttons, video preview → approve/revise, voice-call recaps).
 */

export type ChatMessage =
  | { id: string; from: 'buddy' | 'me'; kind: 'text'; text: string; time?: string }
  | { id: string; from: 'buddy'; kind: 'buttons'; text: string; buttons: string[]; time?: string }
  | { id: string; from: 'buddy'; kind: 'list'; text: string; items: string[]; time?: string }
  | { id: string; from: 'me'; kind: 'voice'; seconds: number; time?: string }
  | {
      id: string;
      from: 'buddy';
      kind: 'video';
      text: string;
      hook: string;
      duration: string;
      buttons: string[];
      time?: string;
    };

export const heroChat: ChatMessage[] = [
  {
    id: 'h1',
    from: 'buddy',
    kind: 'buttons',
    text: 'Morning Maya! Quick check-in: what happened this week that you’d tell a friend about?',
    buttons: ['Something cool!', 'Not today'],
    time: '9:02',
  },
  { id: 'h2', from: 'me', kind: 'voice', seconds: 42, time: '9:04' },
  {
    id: 'h3',
    from: 'buddy',
    kind: 'list',
    text: 'Wait, a client teared up at the logo reveal?? That’s a post. Three angles:',
    items: ['The reveal moment', 'The sketch I almost binned', 'Why I always show the messy middle'],
    time: '9:04',
  },
  { id: 'h4', from: 'me', kind: 'text', text: '2! but as a reel. sending the clip', time: '9:05' },
  {
    id: 'h5',
    from: 'buddy',
    kind: 'video',
    text: 'Cut it to 27s, hook up front, captions on. Have a look.',
    hook: 'I almost binned this sketch',
    duration: '0:27',
    buttons: ['Approve', 'Make it punchier'],
    time: '9:11',
  },
  { id: 'h6', from: 'me', kind: 'text', text: 'Approve obsessed', time: '9:12' },
  {
    id: 'h7',
    from: 'buddy',
    kind: 'text',
    text: 'Done! HD download + caption coming up. That’s 3 posts this week, you’re on a roll.',
    time: '9:12',
  },
];

export const formats = [
  'LinkedIn posts',
  'X threads',
  'Reel scripts',
  'TikTok captions',
  'YouTube Shorts',
  'Carousel hooks',
  'Newsletter intros',
  'Instagram captions',
  'Talking-head edits',
  'Launch announcements',
];

export const showcaseTabs = [
  {
    id: 'nudges',
    icon: AlarmClock,
    title: 'Check-ins',
    blurb: 'Daily or weekly check-ins at the time you choose. One tap to start, one tap to skip.',
    color: 'bg-tint-yellow',
  },
  {
    id: 'drafts',
    icon: PenLine,
    title: 'Voice note to draft',
    blurb: 'Send a voice note or a rough thought. Get a post, thread or script written in your voice.',
    color: 'bg-tint-pink',
  },
  {
    id: 'video',
    icon: Scissors,
    title: 'Clip to edited video',
    blurb: 'Send raw footage. Buddy finds the hook, trims filler and adds captions. You review and approve.',
    color: 'bg-tint-blue',
  },
  {
    id: 'call',
    icon: Phone,
    title: 'Ideation calls',
    blurb: 'Brainstorm on a short voice call. The summary and ideas arrive in your chat afterwards.',
    color: 'bg-tint-green',
  },
  {
    id: 'memory',
    icon: Brain,
    title: 'Brand memory',
    blurb: 'Your audience, tone and topics are kept up to date. Every idea is saved and tracked.',
    color: 'bg-tint-violet',
  },
] as const;

export type ShowcaseId = (typeof showcaseTabs)[number]['id'];

export const draftFormats = [
  {
    id: 'post',
    label: 'LinkedIn post',
    body: [
      'A client cried at her logo reveal last week.',
      'Not because of the final logo. Because of sketch #4, the one I almost deleted.',
      'It had her grandmother’s handwriting in it. Everything after was just polish.',
      'Lesson I keep relearning: show people the messy middle. That’s where the good stuff is hiding.',
    ],
  },
  {
    id: 'thread',
    label: 'X thread',
    body: [
      '1/ I almost binned the sketch that made a client cry (the good kind). A thread:',
      '2/ Sketch #4 was scrappy. Wobbly lines, coffee stain. But it had her gran’s handwriting traced into the “M”.',
      '3/ I nearly skipped it in the deck because it “wasn’t polished”.',
      '4/ Now I always show the messy middle. Polish is cheap. Meaning isn’t.',
    ],
  },
  {
    id: 'script',
    label: 'Reel script',
    body: [
      'HOOK (0–2s): “I almost binned this sketch.” Hold it up to camera.',
      'BEAT 1: Quick flips through sketches 1–3. VO: “These were fine.”',
      'BEAT 2: Slow push on #4. “This one had her gran’s handwriting in it.”',
      'PAYOFF: Final logo reveal + her reaction. Caption: show the messy middle.',
    ],
  },
] as const;

export const videoSteps = ['Transcribed', 'Hook found', 'Ums trimmed', 'Captions on', 'Preview sent'];

export const captionWords = ['I', 'almost', 'binned', 'this', 'sketch.', 'Then', 'she', 'cried.'];

export const callLines = [
  { who: 'Buddy', text: 'So what do people always ask you at the end of a project?' },
  { who: 'You', text: 'Honestly? “Why does a logo cost that much?”' },
  { who: 'Buddy', text: 'Ooh. That’s a whole series. Want to break down one real invoice?' },
];

export const callRecap = {
  text: 'Thanks for the call, Maya! Summary: 4 ideas saved to your board.',
  items: ['“Why a logo costs that much” (series)', 'Invoice breakdown carousel', 'Day-in-the-studio reel', 'Client FAQ thread'],
};

export const brandProfile = {
  name: 'Maya · Brand designer',
  audience: 'Small business owners about to rebrand',
  voice: 'Warm, a bit nerdy, zero hustle-speak',
  topics: ['Process reveals', 'Pricing honesty', 'Client stories', 'Type nerdery'],
  never: ['“Synergy”', 'Fake urgency', 'Hashtag soup'],
  board: {
    Idea: ['Invoice breakdown carousel', 'Studio tour, 30s'],
    Drafted: ['Why a logo costs that much'],
    Posted: ['The sketch I almost binned'],
  },
};

export const steps = [
  {
    n: '01',
    title: 'Say hi on WhatsApp',
    body: 'No app to install and no dashboard to learn. Content Buddy works inside the chat app you already use.',
    color: 'bg-tint-yellow',
  },
  {
    n: '02',
    title: 'Tell it about you',
    body: 'A five-minute conversation about your work, your audience and how you sound. It keeps learning from there.',
    color: 'bg-tint-pink',
  },
  {
    n: '03',
    title: 'Review and post',
    body: 'Check-ins on your schedule, drafts in your voice and edited videos from your raw clips. You approve what goes out.',
    color: 'bg-tint-green',
  },
];

export const week = [
  { day: 'Mon', icon: AlarmClock, title: 'Check-in', body: 'Two-minute chat, three ideas saved', tag: 'Nudge', color: 'bg-tint-yellow' },
  { day: 'Tue', icon: Mic, title: 'Voice note → post', body: '40s ramble becomes a LinkedIn post', tag: 'Draft', color: 'bg-tint-pink' },
  { day: 'Wed', icon: Clapperboard, title: 'Raw clip → reel', body: '2-min take cut to a 27s captioned reel', tag: 'Video', color: 'bg-tint-blue' },
  { day: 'Thu', icon: MessagesSquare, title: 'Reel → thread', body: 'Same story, remixed for X', tag: 'Remix', color: 'bg-tint-violet' },
  { day: 'Fri', icon: Phone, title: 'Ideation call', body: '12-min brainstorm → 4 ideas + recap', tag: 'Call', color: 'bg-tint-green' },
  { day: 'Sat', icon: Moon, title: 'Rest day', body: 'No nudges. Buddy stays quiet.', tag: 'Off', color: 'bg-cream' },
  { day: 'Sun', icon: CalendarDays, title: 'Weekly plan', body: 'Next week’s 3 posts, lined up', tag: 'Plan', color: 'bg-tint-orange' },
];

export const personas = [
  {
    who: 'Creators',
    icon: Video,
    name: 'Jo, travel vlogger',
    quote: 'Turns my 40 minutes of b-roll into three shorts before my coffee’s cold.',
    sample: '“The €4 train that beat my €90 flight”',
    color: 'bg-tint-blue',
  },
  {
    who: 'Coaches',
    icon: Dumbbell,
    name: 'Amara, run coach',
    quote: 'I voice-note after sessions and it hands me tomorrow’s post.',
    sample: '“Why your easy runs should feel boring”',
    color: 'bg-tint-green',
  },
  {
    who: 'Freelancers',
    icon: Palette,
    name: 'Maya, brand designer',
    quote: 'It knows I hate hustle-speak. The drafts actually sound like me.',
    sample: '“I almost binned the sketch that made a client cry”',
    color: 'bg-tint-pink',
  },
  {
    who: 'Founders',
    icon: Rocket,
    name: 'Leo, coffee startup',
    quote: 'Finally posting about what we ship instead of just shipping it.',
    sample: '“We changed one word on checkout. Signups +18%.”',
    color: 'bg-tint-yellow',
  },
  {
    who: 'Small shops',
    icon: Amphora,
    name: 'Priya, ceramics studio',
    quote: 'Kiln-opening videos go out the same day now. Customers love it.',
    sample: '“Opening the kiln: 3 survived, 1 did not”',
    color: 'bg-tint-violet',
  },
];

export const faqs = [
  {
    q: 'Is it really just WhatsApp?',
    a: 'Yep. You chat, send voice notes and drop in videos like you would with a friend. Bigger video files get a quick upload link, and brainstorm calls open in your browser from a link in the chat.',
  },
  {
    q: 'Will it actually sound like me?',
    a: 'That’s the whole point. Buddy keeps a profile of your audience, tone, topics and pet peeves, and learns from every edit you ask for. No “unlock your potential” energy unless that’s genuinely you.',
  },
  {
    q: 'What does it do with my videos?',
    a: 'It transcribes your clip, plans an edit (hook first, trims the rambly bits), burns in captions and sends you a vertical preview. Ask for changes in plain words, approve when you love it, and grab the full-quality download.',
  },
  {
    q: 'Does it post for me?',
    a: 'Not yet. You stay in control: Buddy hands you finished drafts, captions and videos, and you post them wherever you like.',
  },
  {
    q: 'Will it spam me?',
    a: 'Only if you ask it to. You pick daily or weekly check-ins and the time, skip with one tap, and rest days stay quiet.',
  },
  {
    q: 'How much does it cost?',
    a: 'We’re in a small invite-only beta right now and early folks get in free. Join the waitlist and we’ll tell you first when pricing lands.',
  },
];
