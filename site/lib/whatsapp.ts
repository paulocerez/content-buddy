/** Message prefilled in WhatsApp when someone taps the button. */
export const startMessage = 'hi buddy! i’d like to get started';

/** wa.me link to the business number, or null if NEXT_PUBLIC_WHATSAPP_NUMBER isn't set. */
export function whatsappLink(): string | null {
  const digits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? '').replace(/\D/g, '');
  if (!digits) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(startMessage)}`;
}
