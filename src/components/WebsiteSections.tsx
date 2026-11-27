import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { FAQ_ENTRIES, VERTICAL_SOLUTIONS } from '../data/growthosData';

interface NavbarProps {
  onOpenDemo: (defaultTool?: string) => void;
  queueCount: number;
  onOpenQueue: () => void;
}

export function GrowthOsMark() {
  return (
    <svg
      width="28"
      height="28"
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="34"
        height="34"
        rx="9"
        fill="#141414"
        stroke="#262626"
        strokeWidth="2"
      />
      <path
        d="M25.5 13.5C23.9 10.8 21.1 9.2 17.9 9.2C13 9.2 9.2 13.1 9.2 18C9.2 22.9 13 26.8 17.9 26.8C22.4 26.8 26.1 23.6 26.6 19.2H18.2V16.1H29.6V18.4C29.6 25 24.4 29.8 17.9 29.8C11.3 29.8 6.2 24.5 6.2 18C6.2 11.5 11.3 6.2 17.9 6.2C22.4 6.2 26.3 8.5 28.2 12.1L25.5 13.5Z"
        fill="#FFD60A"
      />
    </svg>
  );
}

const NAV_LINKS = [
  { href: '#spatial-core', label: '3D Core' },
  { href: '#territory-map', label: 'Live Map' },
  { href: '#ecosystem', label: 'Ecosystem' },
  { href: '#tools', label: 'Tools' },
];

export function Navbar({ onOpenDemo, queueCount, onOpenQueue }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 h-20 border-b border-carbon bg-obsidian/95 backdrop-blur-md">
      <div className="max-w-7xl mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#spatial-core"
          className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0"
        >
          <GrowthOsMark />
          <span className="font-display text-lg font-extrabold tracking-tight text-ivory">
            Growth<span className="text-gold">OS</span>
          </span>
        </a>

        {/* Zone 2: 4 Clean Single-Line Nav Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-sand hover:text-ivory transition-colors whitespace-nowrap shrink-0"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Primary CTA */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {queueCount > 0 && (
            <button
              type="button"
              onClick={onOpenQueue}
              className="rounded-xl border border-carbon bg-surface px-3.5 py-2 text-xs font-medium text-ivory hover:border-gold/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Queue <span className="font-mono text-gold">({queueCount})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenDemo()}
            className="rounded-xl bg-gold hover:bg-gold-hover px-5 py-2.5 text-sm font-semibold text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Book a Demo
          </button>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((o) => !o)}
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
          className="md:hidden inline-flex items-center justify-center rounded-xl border border-carbon bg-surface p-2.5 text-ivory cursor-pointer"
        >
          {mobileOpen ? (
            <X className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Menu className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-b border-carbon bg-obsidian px-5 py-4 space-y-3">
          <nav className="flex flex-col gap-2">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-ivory hover:bg-surface"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="pt-2 border-t border-carbon flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenDemo();
              }}
              className="w-full rounded-xl bg-gold hover:bg-gold-hover px-4 py-2.5 text-sm font-semibold text-black cursor-pointer"
            >
              Book a Demo
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

const IMPACT_STATS = [
  { figure: '36', label: 'Indian States & UTs', detail: 'Territory discovery coverage via Google Maps Platform' },
  { figure: '85%', label: 'Shorter Onboarding', detail: 'From field merchant discovery to active WhatsApp pipeline' },
  { figure: '0%', label: 'Hallucinated Quotes', detail: 'Business Brain strictly bound to verified company documents' },
  { figure: '10m', label: 'Terminal Auto-Lock', detail: 'Row-level multi-tenant isolation & daily AES-256 backups' },
];

interface LowerWebsiteSectionsProps {
  onOpenDemo: (defaultTool?: string) => void;
}

export function LowerWebsiteSections({ onOpenDemo }: LowerWebsiteSectionsProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  return (
    <>
      {/* Vertical Solutions */}
      <section
        id="solutions"
        aria-labelledby="solutions-heading"
        className="px-5 sm:px-8 py-20 sm:py-24 border-b border-carbon bg-obsidian"
      >
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-gold tracking-wide">
              Industry Deployments
            </p>
            <h2
              id="solutions-heading"
              className="mt-2 font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-ivory [text-wrap:balance]"
            >
              Engineered for Indian SMBs{' '}
              <span className="text-sand">and distributed field fleets.</span>
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {VERTICAL_SOLUTIONS.map((sol) => (
              <article
                key={sol.id}
                className="rounded-2xl border border-carbon bg-surface p-6 flex flex-col justify-between"
              >
                <div>
                  <p className="text-xs font-medium text-gold">{sol.sector}</p>
                  <h3 className="mt-2 font-display text-xl font-bold text-ivory">
                    {sol.title}
                  </h3>
                  <p className="mt-3 text-sm text-sand leading-relaxed">
                    {sol.description}
                  </p>
                  <ul className="mt-5 space-y-2.5">
                    {sol.highlights.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs text-ivory/90"
                      >
                        <Check
                          className="w-3.5 h-3.5 text-emerald shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <p className="mt-6 pt-4 border-t border-carbon text-xs font-medium text-sand">
                  {sol.outcome}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Impact Metrics Strip */}
      <section
        aria-label="Platform Benchmarks"
        className="px-5 sm:px-8 py-16 sm:py-20 border-b border-carbon bg-surface/50"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {IMPACT_STATS.map((stat) => (
            <div key={stat.label} className="border-l border-carbon pl-5">
              <p className="font-display text-4xl sm:text-5xl font-extrabold tabular-nums text-gold">
                {stat.figure}
              </p>
              <p className="mt-2 font-display text-sm font-bold text-ivory">
                {stat.label}
              </p>
              <p className="mt-1 text-xs text-sand leading-relaxed">
                {stat.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Accordion */}
      <section
        id="faq"
        aria-labelledby="faq-heading"
        className="px-5 sm:px-8 py-20 sm:py-24 border-b border-carbon bg-obsidian"
      >
        <div className="max-w-4xl mx-auto">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-gold tracking-wide">
              Common Questions
            </p>
            <h2
              id="faq-heading"
              className="mt-2 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-ivory"
            >
              Architecture, security & integration
            </h2>
          </div>

          <div className="mt-8 divide-y divide-carbon border-y border-carbon">
            {FAQ_ENTRIES.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-display text-base font-bold text-ivory">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-gold shrink-0 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <p className="pb-5 text-sm text-sand leading-relaxed pr-8">
                      {faq.answer}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Conversion CTA Band */}
      <section
        aria-labelledby="cta-heading"
        className="px-5 sm:px-8 py-20 bg-surface/60 border-b border-carbon"
      >
        <div className="max-w-5xl mx-auto rounded-2xl border border-carbon bg-obsidian p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-xl">
            <h2
              id="cta-heading"
              className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-ivory [text-wrap:balance]"
            >
              Ready to unify territory mapping and WhatsApp sales?
            </h2>
            <p className="mt-3 text-sm sm:text-base text-sand leading-relaxed">
              Book a tailored walkthrough for your city corridors, POS merchant fleet, or multi-outlet retail brand.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenDemo('Full Platform')}
            className="self-start lg:self-center inline-flex items-center gap-2 rounded-xl bg-gold hover:bg-gold-hover px-6 py-3.5 text-sm font-semibold text-black transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Book a Live Demo</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="px-5 sm:px-8 py-10 bg-obsidian">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-sand">
          <div className="flex items-center gap-2.5">
            <GrowthOsMark />
            <span className="font-display font-bold text-ivory">GrowthOS</span>
            <span aria-hidden="true">·</span>
            <span>Pune, Maharashtra, India</span>
          </div>
          <p className="text-sand">
            Live geospatial discovery powered by Google Maps Platform.
          </p>
        </div>
      </footer>
    </>
  );
}
