import { describe, expect, it } from 'vitest';
import {
  classifyMessage,
  parseCallPermissionReply,
  parseWebhook,
  type WaInboundMessage,
} from './webhook-parse.js';

const wrap = (value: unknown) => ({
  object: 'whatsapp_business_account',
  entry: [{ changes: [{ field: 'messages', value }] }],
});

describe('parseWebhook', () => {
  it('extracts messages with profile names and statuses with dedupe keys', () => {
    const events = parseWebhook(
      wrap({
        metadata: { phone_number_id: 'pn1' },
        contacts: [{ wa_id: '4915100000000', profile: { name: 'Jane' } }],
        messages: [{ id: 'wamid.1', from: '4915100000000', type: 'text', text: { body: 'hi' } }],
        statuses: [{ id: 'wamid.out', status: 'read', timestamp: '170' }],
      }),
    );
    expect(events).toHaveLength(2);
    expect(events[0]).toMatchObject({
      kind: 'message',
      key: 'message:wamid.1',
      profileName: 'Jane',
    });
    expect(events[1]).toMatchObject({ kind: 'status', key: 'status:wamid.out:read:170' });
  });
  it('ignores other objects and malformed entries', () => {
    expect(parseWebhook({ object: 'page' })).toEqual([]);
    expect(parseWebhook(wrap({ messages: [{ type: 'text' }] }))).toEqual([]);
    expect(parseWebhook(null)).toEqual([]);
  });
});

describe('classifyMessage', () => {
  const base = { id: 'w', from: '1' };
  it('handles text, media and captions', () => {
    expect(classifyMessage({ ...base, type: 'text', text: { body: 'yo' } })).toMatchObject({
      kind: 'text',
      text: 'yo',
    });
    expect(
      classifyMessage({
        ...base,
        type: 'video',
        video: { id: 'm1', mime_type: 'video/mp4', caption: 'cut this' },
      }),
    ).toMatchObject({ kind: 'video', text: 'cut this', media: { id: 'm1' } });
  });
  it('treats video documents as video (uncompressed footage)', () => {
    const m: WaInboundMessage = {
      ...base,
      type: 'document',
      document: { id: 'd1', mime_type: 'video/quicktime', filename: 'take1.mov' },
    };
    expect(classifyMessage(m)).toMatchObject({ kind: 'video', media: { filename: 'take1.mov' } });
  });
  it('maps button replies and template quick replies to interactive', () => {
    expect(
      classifyMessage({
        ...base,
        type: 'interactive',
        interactive: {
          type: 'button_reply',
          button_reply: { id: 'video:approve:1', title: 'Approve' },
        },
      }),
    ).toMatchObject({ kind: 'interactive', text: 'Approve', interactiveId: 'video:approve:1' });
    expect(
      classifyMessage({
        ...base,
        type: 'button',
        button: { payload: "Let's go", text: "Let's go" },
      }),
    ).toMatchObject({
      kind: 'interactive',
    });
  });
  it('marks unknown types unsupported', () => {
    expect(classifyMessage({ ...base, type: 'sticker' })).toMatchObject({
      kind: 'unsupported',
      text: '[sticker message]',
    });
  });
});

describe('WhatsApp calling', () => {
  it('parses calls webhooks into call and call_status events', () => {
    const events = parseWebhook({
      object: 'whatsapp_business_account',
      entry: [
        {
          changes: [
            {
              field: 'calls',
              value: {
                calls: [
                  {
                    id: 'wacid.1',
                    event: 'connect',
                    direction: 'BUSINESS_INITIATED',
                    session: { sdp_type: 'answer', sdp: 'v=0' },
                  },
                ],
                statuses: [
                  {
                    id: 'wacid.1',
                    type: 'call',
                    status: 'ACCEPTED',
                    biz_opaque_callback_data: 'sc1',
                  },
                ],
              },
            },
          ],
        },
      ],
    });
    expect(events).toEqual([
      expect.objectContaining({ kind: 'call', key: 'call:wacid.1:connect' }),
      expect.objectContaining({ kind: 'call_status', key: 'call_status:wacid.1:ACCEPTED' }),
    ]);
  });

  it('reads call permission replies', () => {
    const msg = (reply: object): WaInboundMessage => ({
      id: 'w',
      from: '1',
      type: 'interactive',
      interactive: { type: 'call_permission_reply', call_permission_reply: reply },
    });
    expect(
      parseCallPermissionReply(msg({ response: 'accept', expiration_timestamp: 1_800_000_000 })),
    ).toEqual({ accepted: true, permanent: false, expiresAt: new Date(1_800_000_000_000) });
    expect(parseCallPermissionReply(msg({ response: 'accept', is_permanent: true }))).toMatchObject(
      {
        accepted: true,
        permanent: true,
      },
    );
    expect(parseCallPermissionReply(msg({ response: 'reject' }))).toMatchObject({
      accepted: false,
    });
    expect(classifyMessage(msg({ response: 'reject' }))).toMatchObject({
      kind: 'interactive',
      interactiveId: 'call_permission:reject',
    });
    expect(parseCallPermissionReply({ id: 'w', from: '1', type: 'text' })).toBeNull();
  });
});
