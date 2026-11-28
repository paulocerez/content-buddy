// WhatsApp only permits free-form messages within 24h of the user's last
// inbound message. Outside that window only approved templates may be sent.
export const WHATSAPP_WINDOW_MS = 24 * 60 * 60 * 1000;

export interface WhatsAppWindow {
  isOpen: boolean;
  expiresAt: Date | null;
  secondsRemaining: number | null;
}

export function computeWhatsAppWindow(
  lastInboundAt: Date | null,
  now = Date.now(),
): WhatsAppWindow {
  if (!lastInboundAt) return { isOpen: false, expiresAt: null, secondsRemaining: null };
  const expiresMs = lastInboundAt.getTime() + WHATSAPP_WINDOW_MS;
  const remainingMs = expiresMs - now;
  if (remainingMs <= 0) return { isOpen: false, expiresAt: null, secondsRemaining: null };
  return {
    isOpen: true,
    expiresAt: new Date(expiresMs),
    secondsRemaining: Math.floor(remainingMs / 1000),
  };
}
