import { describe, expect, it } from 'vitest';
import { buildUserContent } from './run-turn.js';

const msg = (over: Record<string, unknown>) =>
  ({
    id: crypto.randomUUID(),
    type: 'text',
    textBody: null,
    interactiveId: null,
    mediaAssetId: null,
    transcription: null,
    ...over,
  }) as never;

describe('buildUserContent', () => {
  it('renders each WhatsApp message type for the agent', async () => {
    const asset = {
      id: 'asset-1',
      kind: 'raw_video',
      durationSec: 34.27,
      width: 1080,
      height: 1920,
      filename: null,
      mimeType: 'video/mp4',
    };
    const blocks = await buildUserContent(
      [
        msg({ type: 'text', textBody: 'Here is my clip' }),
        msg({ type: 'video', mediaAssetId: 'asset-1', textBody: 'launch day' }),
        msg({ type: 'audio', transcription: 'I want to talk about pricing' }),
        msg({ type: 'interactive', textBody: 'Approve', interactiveId: 'video:approve:j1' }),
        msg({ type: 'text', textBody: '   ' }),
      ],
      new Map([['asset-1', asset as never]]),
      async () => null,
    );
    const texts = blocks.map((b) => (b.type === 'text' ? b.text : b.type));
    expect(texts).toEqual([
      'Here is my clip',
      '[Video received: asset_id=asset-1, 34.3s, 1080x1920] Caption: launch day',
      '[Voice note, transcribed]: I want to talk about pricing',
      '[Tapped button: "Approve" (id: video:approve:j1)]',
    ]);
  });
});
