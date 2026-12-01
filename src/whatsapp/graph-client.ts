/**
 * WhatsApp Cloud API client. Adapted from vetpal whatsapp/graph-client.ts,
 * trimmed to a single business number (no Embedded Signup / token exchange)
 * and extended with video/document media, interactive buttons and CTA URLs.
 */
import { env } from '../env.js';
import { logger } from '../logger.js';

export interface GraphSendMessageResponse {
  messaging_product: 'whatsapp';
  contacts?: Array<{ input: string; wa_id: string }>;
  messages?: Array<{ id: string }>;
}

export interface GraphMediaMetadata {
  id: string;
  url: string;
  mime_type?: string;
  sha256?: string;
  file_size?: number;
}

export type OutboundMediaType = 'image' | 'audio' | 'video' | 'document';

export interface ReplyButton {
  id: string;
  /** Max 20 chars (WhatsApp limit). */
  title: string;
}

export interface CallPermissionState {
  /** Meta's permission status, e.g. "granted", "temporary", "no_permission", "expired". */
  status: string;
  expiresAt: Date | null;
  /** Whether Meta would let us start a call right now (accounts for its rate limits). */
  canStartCall: boolean;
}

interface GraphCallPermissionsResponse {
  permission?: { status?: string; expiration_time?: number };
  actions?: Array<{ action_name?: string; can_perform_action?: boolean }>;
}

export class WhatsAppGraphError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown,
  ) {
    super(message);
    this.name = 'WhatsAppGraphError';
  }
}

function graphErrorMessage(body: unknown, status: number): string {
  const error = (body as { error?: Record<string, unknown> } | null)?.error;
  const base =
    typeof error?.message === 'string'
      ? error.message
      : `WhatsApp Graph request failed with ${status}`;
  const details = (error?.error_data as { details?: unknown } | undefined)?.details;
  return typeof details === 'string' && details.trim() ? `${base} — ${details}` : base;
}

export class WhatsAppGraphClient {
  constructor(
    private readonly phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID,
    private readonly accessToken = env.WHATSAPP_ACCESS_TOKEN,
    private readonly baseUrl = 'https://graph.facebook.com',
    private readonly version = env.META_GRAPH_API_VERSION,
  ) {}

  private send(payload: Record<string, unknown>): Promise<GraphSendMessageResponse> {
    return this.request<GraphSendMessageResponse>(
      `/${this.version}/${this.phoneNumberId}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          ...payload,
        }),
      },
    );
  }

  sendText(input: { to: string; text: string; contextMessageId?: string; previewUrl?: boolean }) {
    return this.send({
      to: input.to,
      type: 'text',
      ...(input.contextMessageId ? { context: { message_id: input.contextMessageId } } : {}),
      text: { body: input.text, preview_url: input.previewUrl ?? false },
    });
  }

  sendMedia(input: {
    to: string;
    type: OutboundMediaType;
    mediaId?: string;
    link?: string;
    caption?: string;
    filename?: string;
  }) {
    const media: Record<string, string> = {};
    if (input.mediaId) media.id = input.mediaId;
    else if (input.link) media.link = input.link;
    else throw new Error('sendMedia requires mediaId or link');
    // Audio does not support captions on the Cloud API.
    if (input.caption && input.type !== 'audio') media.caption = input.caption;
    if (input.filename && input.type === 'document') media.filename = input.filename;
    return this.send({ to: input.to, type: input.type, [input.type]: media });
  }

  /** Up to 3 quick-reply buttons. Only valid inside the 24h window. */
  sendButtons(input: { to: string; body: string; buttons: ReplyButton[]; footer?: string }) {
    if (input.buttons.length < 1 || input.buttons.length > 3) {
      throw new Error('WhatsApp reply buttons: 1-3 buttons required');
    }
    return this.send({
      to: input.to,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: input.body.slice(0, 1024) },
        ...(input.footer ? { footer: { text: input.footer.slice(0, 60) } } : {}),
        action: {
          buttons: input.buttons.map((b) => ({
            type: 'reply',
            reply: { id: b.id, title: b.title.slice(0, 20) },
          })),
        },
      },
    });
  }

  /** A single call-to-action URL button. Only valid inside the 24h window. */
  sendCtaUrl(input: { to: string; body: string; buttonText: string; url: string }) {
    return this.send({
      to: input.to,
      type: 'interactive',
      interactive: {
        type: 'cta_url',
        body: { text: input.body.slice(0, 1024) },
        action: {
          name: 'cta_url',
          parameters: { display_text: input.buttonText.slice(0, 20), url: input.url },
        },
      },
    });
  }

  /**
   * Ask the user for permission to call them (WhatsApp Business Calling).
   * Only valid inside the 24h window; Meta rate-limits how often it can be sent.
   */
  sendCallPermissionRequest(input: { to: string; body: string }) {
    return this.send({
      to: input.to,
      type: 'interactive',
      interactive: {
        type: 'call_permission_request',
        body: { text: input.body.slice(0, 1024) },
        action: { name: 'call_permission_request' },
      },
    });
  }

  /** Current call permission for a user; the source of truth before dialing. */
  async getCallPermission(waId: string): Promise<CallPermissionState> {
    const res = await this.request<GraphCallPermissionsResponse>(
      `/${this.version}/${this.phoneNumberId}/call_permissions?user_wa_id=${encodeURIComponent(waId)}`,
    );
    const exp = res.permission?.expiration_time;
    return {
      status: res.permission?.status ?? 'unknown',
      expiresAt: exp ? new Date(exp * 1000) : null,
      canStartCall:
        res.actions?.find((a) => a.action_name === 'start_call')?.can_perform_action === true,
    };
  }

  sendTemplate(input: {
    to: string;
    templateName: string;
    languageCode: string;
    components?: unknown[];
  }) {
    return this.send({
      to: input.to,
      type: 'template',
      template: {
        name: input.templateName,
        language: { code: input.languageCode },
        ...(input.components?.length ? { components: input.components } : {}),
      },
    });
  }

  async markRead(messageId: string, showTyping = false): Promise<void> {
    await this.request(`/${this.version}/${this.phoneNumberId}/messages`, {
      method: 'POST',
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        status: 'read',
        message_id: messageId,
        ...(showTyping ? { typing_indicator: { type: 'text' } } : {}),
      }),
    });
  }

  getMediaMetadata(mediaId: string): Promise<GraphMediaMetadata> {
    return this.request<GraphMediaMetadata>(`/${this.version}/${mediaId}`);
  }

  async downloadMedia(url: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${this.accessToken}` } });
    if (!response.ok) {
      throw new WhatsAppGraphError(
        `Failed to download WhatsApp media (${response.status})`,
        response.status,
        await response.text().catch(() => ''),
      );
    }
    const mimeType =
      response.headers.get('content-type')?.split(';')[0]?.trim() || 'application/octet-stream';
    return { buffer: Buffer.from(await response.arrayBuffer()), mimeType };
  }

  async uploadMedia(input: {
    buffer: Buffer;
    mimeType: string;
    filename: string;
  }): Promise<string> {
    const form = new FormData();
    form.append('messaging_product', 'whatsapp');
    form.append('type', input.mimeType);
    form.append(
      'file',
      new Blob([new Uint8Array(input.buffer)], { type: input.mimeType }),
      input.filename,
    );
    const response = await fetch(`${this.baseUrl}/${this.version}/${this.phoneNumberId}/media`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.accessToken}` },
      body: form,
    });
    const body = (await response.json().catch(() => null)) as { id?: string } | null;
    if (!response.ok || !body?.id) {
      logger.warn({ status: response.status, body }, '[WhatsAppGraph] media upload failed');
      throw new WhatsAppGraphError(graphErrorMessage(body, response.status), response.status, body);
    }
    return body.id;
  }

  private async request<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.accessToken}`,
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      logger.warn({ path, status: response.status, body }, '[WhatsAppGraph] request failed');
      throw new WhatsAppGraphError(graphErrorMessage(body, response.status), response.status, body);
    }
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }
}

export const graph = new WhatsAppGraphClient();
