import { Mascot } from './ui';

export function Footer() {
  return (
    <footer className="px-5 pt-6 pb-12 sm:px-8">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-sm text-ink-soft sm:flex-row">
        <div className="flex items-center gap-2 font-display text-lg font-bold text-ink">
          <Mascot className="size-7" /> Content Buddy
        </div>
        <p>Made with too many voice notes. © {new Date().getFullYear()}</p>
      </div>
    </footer>
  );
}
