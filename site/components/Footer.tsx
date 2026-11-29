import { Mascot } from './ui';

export function Footer() {
  return (
    <footer className="px-5 pt-4 pb-10 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-ink-soft sm:flex-row">
        <div className="flex items-center gap-2 font-medium text-ink">
          <Mascot className="size-6" /> Content Buddy
        </div>
        <p>© {new Date().getFullYear()} Content Buddy</p>
      </div>
    </footer>
  );
}
