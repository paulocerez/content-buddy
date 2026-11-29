import { Landing } from '@/components/Landing';
import { whatsappLink, whatsappQr } from '@/lib/whatsapp';

export default async function Home() {
  const link = whatsappLink();
  const qr = link ? await whatsappQr(link) : null;
  return <Landing whatsapp={link ? { link, qr: qr! } : null} />;
}
