/**
 * Pure parsing of Meta webhook payloads into flat events. Each event carries a
 * stable dedupe key (pattern from vetpal processWebhook).
 */

export interface WaInboundMessage {
  id: string;
  from: string;
  timestamp?: string;
  type: string;
  text?: { body?: string };
  image?: { id: string; mime_type?: string; caption?: string };
  audio?: { id: string; mime_type?: string; voice?: boolean };
  video?: { id: string; mime_type?: string; caption?: string };
  document?: { id: string; mime_type?: string; caption?: string; filename?: string };
  interactive?: {
    type: 'button_reply' | 'list_reply' | string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string };
    /** Answer to a call permission request (WhatsApp Business Calling). */
    call_permission_reply?: {
      response?: 'accept' | 'reject' | string;
      is_permanent?: boolean;
      /** Unix seconds. */
      expiration_timestamp?: number;
      response_source?: string;
    };
  };
  /** Quick-reply tap on a template button. */
  button?: { payload?: string; text?: string };
  context?: { id?: string };
}

export interface WaStatus {
  id: string;
  status: 'sent' | 'delivered' | 'read' | 'failed' | string;
  timestamp?: string;
  recipient_id?: string;
  errors?: Array<{ code?: number; title?: string; message?: string }>;
}

/** WhatsApp Business Calling: call lifecycle event (`calls` webhook field). */
export interface WaCall {
  /** Meta call id, e.g. "wacid.…". */
  id: string;
  event: 'connect' | 'terminate' | string;
  direction?: 'BUSINESS_INITIATED' | 'USER_INITIATED' | string;
  from?: string;
  to?: string;
  timestamp?: string;
  session?: { sdp_type?: string; sdp?: string };
  /** On terminate: COMPLETED or FAILED. */
  status?: string;
  duration?: number;
  biz_opaque_callback_data?: string;
}

/** WhatsApp Business Calling: business-initiated call progress (RINGING / ACCEPTED / REJECTED). */
export interface WaCallStatus {
  id: string;
  type?: string;
  status: string;
  timestamp?: string;
  recipient_id?: string;
  biz_opaque_callback_data?: string;
}

export type WebhookEvent =
  | {
      kind: 'message';
      key: string;
      message: WaInboundMessage;
      profileName?: string;
      phoneNumberId?: string;
    }
  | { kind: 'status'; key: string; status: WaStatus }
  | { kind: 'call'; key: string; call: WaCall }
  | { kind: 'call_status'; key: string; status: WaCallStatus };

interface WebhookBody {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: Array<{ wa_id?: string; profile?: { name?: string } }>;
        messages?: WaInboundMessage[];
        statuses?: WaStatus[];
        calls?: WaCall[];
      };
    }>;
  }>;
}

export function parseWebhook(body: unknown): WebhookEvent[] {
  const events: WebhookEvent[] = [];
  const b = body as WebhookBody;
  if (b?.object !== 'whatsapp_business_account') return events;
  for (const entry of b.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      if (!value) continue;
      if (change.field === 'calls') {
        for (const call of value.calls ?? []) {
          if (!call?.id || !call.event) continue;
          events.push({ kind: 'call', key: `call:${call.id}:${call.event}`, call });
        }
        for (const status of (value.statuses ?? []) as WaCallStatus[]) {
          if (!status?.id || !status.status) continue;
          events.push({
            kind: 'call_status',
            key: `call_status:${status.id}:${status.status}`,
            status,
          });
        }
        continue;
      }
      if (change.field && change.field !== 'messages') continue;
      for (const message of value.messages ?? []) {
        if (!message?.id || !message.from) continue;
        const profileName = value.contacts?.find((c) => c.wa_id === message.from)?.profile?.name;
        events.push({
          kind: 'message',
          key: `message:${message.id}`,
          message,
          profileName,
          phoneNumberId: value.metadata?.phone_number_id,
        });
      }
      for (const status of value.statuses ?? []) {
        if (!status?.id) continue;
        events.push({
          kind: 'status',
          key: `status:${status.id}:${status.status}:${status.timestamp ?? ''}`,
          status,
        });
      }
    }
  }
  return events;
}

export interface MediaRef {
  id: string;
  mimeType?: string;
  caption?: string;
  filename?: string;
}

export type ResolvedKind =
  'text' | 'image' | 'audio' | 'video' | 'document' | 'interactive' | 'unsupported';

/** Classify a message and pull out the text / media / button reference. */
export function classifyMessage(m: WaInboundMessage): {
  kind: ResolvedKind;
  text: string | null;
  media: MediaRef | null;
  interactiveId: string | null;
} {
  switch (m.type) {
    case 'text':
      return { kind: 'text', text: m.text?.body ?? '', media: null, interactiveId: null };
    case 'image':
    case 'audio':
    case 'video':
    case 'document': {
      const raw = m[m.type];
      if (!raw?.id) break;
      const media: MediaRef = {
        id: raw.id,
        mimeType: raw.mime_type,
        caption: 'caption' in raw ? raw.caption : undefined,
        filename: 'filename' in raw ? raw.filename : undefined,
      };
      // Founders often send footage as a document to dodge WhatsApp compression.
      const kind =
        m.type === 'document' && media.mimeType?.startsWith('video/')
          ? 'video'
          : (m.type as ResolvedKind);
      return { kind, text: media.caption ?? null, media, interactiveId: null };
    }
    case 'interactive': {
      const permission = parseCallPermissionReply(m);
      if (permission) {
        const text = permission.accepted
          ? `Call permission granted${permission.permanent ? ' (always)' : permission.expiresAt ? ` until ${permission.expiresAt.toISOString()}` : ''}`
          : 'Call permission declined';
        return {
          kind: 'interactive',
          text,
          media: null,
          interactiveId: `call_permission:${permission.accepted ? 'accept' : 'reject'}`,
        };
      }
      const reply = m.interactive?.button_reply ?? m.interactive?.list_reply;
      if (!reply) break;
      return { kind: 'interactive', text: reply.title, media: null, interactiveId: reply.id };
    }
    case 'button':
      return {
        kind: 'interactive',
        text: m.button?.text ?? m.button?.payload ?? '',
        media: null,
        interactiveId: m.button?.payload ?? null,
      };
  }
  return {
    kind: 'unsupported',
    text: `[${m.type || 'unknown'} message]`,
    media: null,
    interactiveId: null,
  };
}

/** Button ids for phone-call consent (normal phone calls have no WhatsApp permission prompt). */
export const CALL_CONSENT_YES = 'call_consent:yes';
export const CALL_CONSENT_NO = 'call_consent:no';

export interface CallPermissionReply {
  accepted: boolean;
  permanent: boolean;
  expiresAt: Date | null;
}

/** The founder's answer to a call permission request, or null for other messages. */
export function parseCallPermissionReply(m: WaInboundMessage): CallPermissionReply | null {
  if (m.type !== 'interactive' || m.interactive?.type !== 'call_permission_reply') return null;
  const reply = m.interactive.call_permission_reply;
  if (!reply) return null;
  const accepted = reply.response === 'accept';
  return {
    accepted,
    permanent: accepted && reply.is_permanent === true,
    expiresAt:
      accepted && reply.expiration_timestamp ? new Date(reply.expiration_timestamp * 1000) : null,
  };
}
