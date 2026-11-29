const cols = [
  {
    title: 'product',
    links: [
      { href: '#features', label: 'features' },
      { href: '#notes', label: 'why we built it' },
      { href: '#join', label: 'early access' },
      { href: '#faq', label: 'faq' },
    ],
  },
];

export function Footer() {
  return (
    <footer className="overflow-hidden px-5 pt-16 sm:px-8">
      <div className="mx-auto grid max-w-6xl grid-cols-2 gap-10 text-[15px] md:grid-cols-4">
        {cols.map((c) => (
          <div key={c.title} className="flex flex-col gap-2">
            <span className="font-medium">{c.title}</span>
            {c.links.map((l) => (
              <a key={l.href} href={l.href} className="text-ink-soft hover:text-ink">
                {l.label}
              </a>
            ))}
          </div>
        ))}
        <div className="col-span-2 flex flex-col gap-2 md:col-start-4 md:col-span-1">
          <span className="font-medium">privacy</span>
          <p className="text-ink-soft">
            content buddy only sees what you send to its chat. it can’t read your other whatsapp conversations.
          </p>
        </div>
      </div>
      <div
        className="mt-20 text-center font-pixel text-[9.6vw] leading-[0.8] tracking-[-0.04em] whitespace-nowrap text-transparent select-none"
        style={{
          backgroundImage:
            'linear-gradient(90deg, rgba(255,255,255,.35) 50%, transparent 50%), linear-gradient(rgba(255,255,255,.35) 50%, transparent 50%), linear-gradient(180deg, #3ad276, #128c4a)',
          backgroundSize: '0.08em 0.08em, 0.08em 0.08em, 100% 100%',
          WebkitBackgroundClip: 'text',
          backgroundClip: 'text',
        }}
        aria-hidden="true"
      >
        content buddy
      </div>
      <p className="py-6 text-center text-xs text-muted">© {new Date().getFullYear()} content buddy</p>
    </footer>
  );
}
