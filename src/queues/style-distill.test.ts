import { beforeEach, describe, expect, it, vi } from 'vitest';

const jobs = new Map<string, { delayed: boolean; promote: () => void }>();
const added: { jobId?: string; delay?: number }[] = [];

vi.mock('bullmq', () => ({
  Queue: class {
    async add(_name: string, _data: unknown, opts: { jobId?: string; delay?: number }) {
      added.push(opts);
      if (opts.jobId && !jobs.has(opts.jobId)) {
        const job = { delayed: (opts.delay ?? 0) > 0, promote: () => (job.delayed = false) };
        jobs.set(opts.jobId, job);
      }
    }
    async getJob(id: string) {
      const j = jobs.get(id);
      return j && { isDelayed: async () => j.delayed, promote: async () => j.promote() };
    }
  },
}));

const { enqueueStyleDistill, STYLE_DISTILL_DEBOUNCE_MS } = await import('./index.js');

describe('enqueueStyleDistill', () => {
  beforeEach(() => {
    jobs.clear();
    added.length = 0;
  });

  it('uses one debounced job per founder', async () => {
    await enqueueStyleDistill('f1');
    await enqueueStyleDistill('f1');
    expect(added.map((o) => o.jobId)).toEqual(['style-f1', 'style-f1']);
    expect(added[0]!.delay).toBe(STYLE_DISTILL_DEBOUNCE_MS);
    expect(jobs.size).toBe(1);
  });

  it('promotes a pending delayed job for an immediate refresh', async () => {
    await enqueueStyleDistill('f1');
    await enqueueStyleDistill('f1', 0);
    expect(added).toHaveLength(1);
    expect(jobs.get('style-f1')!.delayed).toBe(false);
  });
});
