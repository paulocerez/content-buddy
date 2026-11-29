import { Landing } from '@/components/Landing';
import { whatsappLink } from '@/lib/whatsapp';

export default function Home() {
  return <Landing whatsappLink={whatsappLink()} />;
}
