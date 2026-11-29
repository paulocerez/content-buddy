import { Faq } from '@/components/Faq';
import { FinalCta } from '@/components/FinalCta';
import { Footer } from '@/components/Footer';
import { FormatMarquee } from '@/components/FormatMarquee';
import { Hero } from '@/components/Hero';
import { HowItWorks } from '@/components/HowItWorks';
import { Nav } from '@/components/Nav';
import { Personas } from '@/components/Personas';
import { Showcase } from '@/components/Showcase';
import { WeekTimeline } from '@/components/WeekTimeline';

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <FormatMarquee />
        <Showcase />
        <HowItWorks />
        <WeekTimeline />
        <Personas />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
