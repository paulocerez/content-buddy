import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  env: { FLY_API_TOKEN: 'tok' as string | undefined, FLY_APP_NAME: 'content-buddy' },
  ready: false,
}));

vi.mock('../env.js', () => ({ env: state.env }));
vi.mock('../logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
  errMsg: (e: unknown) => String(e),
}));
vi.mock('../queues/redis.js', () => ({
  redis: () => ({ exists: async () => (state.ready ? 1 : 0) }),
}));

const machines = [
  { id: 'app1', state: 'started', config: { metadata: { fly_process_group: 'app' } } },
  { id: 'voice1', state: 'stopped', config: { metadata: { fly_process_group: 'voice' } } },
];
const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
  if (url.endsWith('/machines')) return new Response(JSON.stringify(machines));
  return new Response('{}');
});

describe('ensureVoiceAgent', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockClear();
    state.ready = false;
    state.env.FLY_API_TOKEN = 'tok';
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is a no-op outside Fly (local dev)', async () => {
    state.env.FLY_API_TOKEN = undefined;
    const { ensureVoiceAgent } = await import('./machine.js');
    expect(await ensureVoiceAgent()).toBe('ready');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reports ready when the agent heartbeat is present', async () => {
    state.ready = true;
    const { ensureVoiceAgent } = await import('./machine.js');
    expect(await ensureVoiceAgent()).toBe('ready');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('starts only the stopped voice machine, throttled while polling', async () => {
    const { ensureVoiceAgent } = await import('./machine.js');
    expect(await ensureVoiceAgent()).toBe('starting');
    expect(await ensureVoiceAgent()).toBe('starting');
    const starts = fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST');
    expect(starts).toHaveLength(1);
    expect(starts[0]![0]).toBe(
      'https://api.machines.dev/v1/apps/content-buddy/machines/voice1/start',
    );
  });
});
