import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { Menu, X } from 'lucide-react';
import { cx } from '~/lib/ui';
import { ClientOnly } from '~/components/ui/ClientOnly';
import { MotionToggle } from '~/components/MotionPreference';

export function LogoMark({ className = '', size = 36 }: { className?: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={cx('block', className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="20" />
      <path d="M24 8v16M24 24l6 4" />
      <circle cx="24" cy="24" r="6" strokeWidth="1.2" strokeOpacity="0.6" />
      <path d="M14 34c0-6 8-10 20-10" strokeWidth="1.2" strokeOpacity="0.4" />
    </svg>
  );
}

const NAV_LINKS = [
  { to: '/', label: 'Canvas' },
  { to: '/chart', label: 'Chart' },
  { to: '/canvas', label: 'Wheel' },
  { to: '/child-wallpaper', label: 'Child' },
  { to: '/dasha', label: 'Daśā' },
  { to: '/rashifal', label: 'Rashifal' },
  { to: '/sky', label: 'Sky' },
  { to: '/match', label: 'Match' },
  { to: '/atlas', label: 'Atlas' },
  { to: '/profiles', label: 'Profiles' },
  { to: '/feedback', label: 'Feedback' },
] as const;

const READING_LINKS = [
  { to: '/face-reading', label: 'Face Reading' },
  { to: '/palm-reading', label: 'Palm Reading' },
  { to: '/predictions', label: 'Predictions' },
] as const;

const FOOTER_EXTRA_LINKS = [
  { to: '/pricing', label: 'Pricing' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/account', label: 'Account' },
] as const;

export function Nav() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const readingsRef = useRef<HTMLDetailsElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    if (readingsRef.current) {
      readingsRef.current.open = false;
    }
  }, [location.pathname]);

  const closeReadings = () => {
    if (readingsRef.current) {
      readingsRef.current.open = false;
    }
  };

  return (
    <nav
      className="fixed top-0 left-0 right-0 z-40 border-b border-gold/10 bg-void/90 px-4 py-3 backdrop-blur-md md:px-6"
      role="navigation"
      aria-label="Main navigation"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
        <Link to="/" className="flex shrink-0 items-center gap-2" aria-label="Nakshatra Canvas home">
          <LogoMark size={28} className="text-gold shrink-0" />
          <span className="display whitespace-nowrap text-lg tracking-tight text-bone sm:text-xl">
            Nakshatra Canvas
          </span>
        </Link>

        <div className="hidden items-center gap-0.5 rounded-xl border border-gold/20 bg-void/80 p-1 lg:flex">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className={cx(
                'mono nc-nav-link whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[10px] uppercase tracking-wider transition-colors',
                location.pathname === link.to
                  ? 'bg-gold/15 text-gold'
                  : 'text-mute hover:bg-gold/5 hover:text-bone'
              )}
              aria-current={location.pathname === link.to ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
          <details ref={readingsRef} className="relative">
            <summary className="mono nc-nav-link cursor-pointer list-none whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[10px] uppercase tracking-wider text-mute hover:bg-gold/5 hover:text-bone [&::-webkit-details-marker]:hidden">
              Readings
            </summary>
            <div className="absolute right-0 z-50 mt-2 flex min-w-max flex-col gap-1 rounded-xl border border-gold/20 bg-void/95 p-1.5 shadow-xl backdrop-blur-md">
              {READING_LINKS.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={closeReadings}
                  className={cx(
                    'mono nc-nav-link whitespace-nowrap rounded-lg px-3 py-1.5 text-[10px] uppercase tracking-widest transition-colors',
                    location.pathname === link.to
                      ? 'bg-gold/15 text-gold'
                      : 'text-mute hover:bg-gold/5 hover:text-bone'
                  )}
                  aria-current={location.pathname === link.to ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </details>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            to="/chart"
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-1.5 font-serif text-sm tracking-wide text-void shadow-lg transition-colors hover:from-gold-light hover:to-gold sm:inline-flex"
          >
            Create Chart
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gold/25 bg-void/70 text-bone transition-colors hover:border-gold hover:text-gold lg:hidden"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav-menu"
          className="mx-auto mt-3 max-h-[calc(100dvh-5rem)] max-w-7xl overflow-y-auto rounded-2xl border border-gold/20 bg-void/95 p-3 shadow-2xl backdrop-blur-md lg:hidden"
        >
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {[...NAV_LINKS, ...READING_LINKS, ...FOOTER_EXTRA_LINKS].map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={cx(
                  'mono whitespace-nowrap rounded-lg px-3 py-2 text-[11px] uppercase tracking-wider transition-colors',
                  location.pathname === link.to
                    ? 'bg-gold/15 text-gold'
                    : 'text-mute hover:bg-gold/5 hover:text-bone'
                )}
                aria-current={location.pathname === link.to ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
          </div>
          <Link
            to="/chart"
            onClick={() => setMobileOpen(false)}
            className="mt-3 flex w-full items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 font-serif text-sm tracking-wide text-void"
          >
            Create Chart
          </Link>
        </div>
      )}
    </nav>
  );
}

export function Footer() {
  const location = useLocation();
  return (
    <footer className="relative z-10 border-t border-gold/10 bg-void/70 backdrop-blur" role="contentinfo">
      <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <div className="grid gap-8 md:grid-cols-[1fr_1.5fr_1fr]">
          <div>
            <Link to="/" className="flex items-center gap-2" aria-label="Nakshatra Canvas home">
              <LogoMark size={24} className="text-gold shrink-0" />
              <span className="display text-lg tracking-tight text-bone">Nakshatra Canvas</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-mute">
              Your birth chart as a living wallpaper. Vedic precision meets cinematic craft.
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <ul className="flex flex-wrap items-center justify-start gap-x-5 gap-y-2.5 md:justify-center">
              {[...NAV_LINKS, ...READING_LINKS, ...FOOTER_EXTRA_LINKS].map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className="mono nc-nav-link whitespace-nowrap text-[10px] uppercase tracking-widest text-mute transition-colors hover:text-gold"
                    aria-current={location.pathname === link.to ? 'page' : undefined}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-2 md:items-end md:text-right">
            <p className="mono text-[10px] uppercase tracking-widest text-mute">
              Lāhiri ayanāṃśa · Whole-sign houses · Vimśottarī daśā
            </p>
            <p className="mono text-[10px] text-mute">
              Built on Cloudflare Workers · TanStack Start · <span className="whitespace-nowrap">React 19</span>
            </p>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-gold/10 pt-6 md:flex-row">
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/timus16/GOGAJI"
              target="_blank"
              rel="noopener noreferrer"
              className="text-mute transition-colors hover:text-gold"
              aria-label="GitHub repository"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 0C5.374 0 0 5.373 0 12c0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23A11.509 11.509 0 0112 5.803c1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576C20.566 21.797 24 17.3 24 12c0-6.627-5.373-12-12-12z" />
              </svg>
            </a>
          </div>
          <div className="flex items-center gap-3">
            <p className="mono text-[10px] uppercase tracking-widest text-mute">
              <ClientOnly fallback={<>© 2026 Nakshatra Canvas</>}>
                {() => <>© {new Date().getFullYear()} Nakshatra Canvas</>}
              </ClientOnly>
            </p>
            <MotionToggle />
          </div>
        </div>
      </div>
    </footer>
  );
}
