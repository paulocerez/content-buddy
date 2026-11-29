import { EarlyAccess } from '@/components/EarlyAccess';
import { Faq } from '@/components/Faq';
import { Features } from '@/components/Features';
import { Footer } from '@/components/Footer';
import { Hero } from '@/components/Hero';
import { Nav } from '@/components/Nav';
import { Notes } from '@/components/Notes';
import { Personas } from '@/components/Personas';

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Features />
        <Notes />
        <Personas />
        <EarlyAccess />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
