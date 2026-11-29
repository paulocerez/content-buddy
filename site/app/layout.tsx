import type { Metadata, Viewport } from 'next';
import { Caveat_Brush, Kalam } from 'next/font/google';
import { Providers } from '@/components/Providers';
import { site, siteUrl } from '@/lib/site';
import './globals.css';

const marker = Caveat_Brush({ subsets: ['latin'], weight: '400', variable: '--nf-marker', display: 'swap' });
const hand = Kalam({ subsets: ['latin'], weight: ['300', '400', '700'], variable: '--nf-hand', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: site.title,
  description: site.description,
  openGraph: {
    title: site.title,
    description: site.description,
    siteName: site.name,
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title: site.title, description: site.description },
};

export const viewport: Viewport = {
  themeColor: '#ffffff',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${marker.variable} ${hand.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
