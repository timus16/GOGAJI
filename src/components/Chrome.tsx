import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { ChevronDown, Menu, X } from 'lucide-react';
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

const PRIMARY_LINKS = [
  { to: '/chart', label: 'Chart' },
  { to: '/canvas', label: 'Wheel' },
  { to: '/dasha', label: 'Daśā' },
  { to: '/rashifal', label: 'Rashifal' },
  { to: '/pricing', label: 'Pricing' },
] as const;

const MORE_LINKS = [
  { to: '/child-wallpaper', label: 'Child Wallpaper' },
  { to: '/sky', label: 'Live Sky' },
  { to: '/match', label: 'Matchmaking' },
  { to: '/atlas', label: 'Nakshatra Atlas' },
  { to: '/predictions', label: 'Predictions' },
  { to: '/face-reading', label: 'Face Reading' },
  { to: '/palm-reading', label: 'Palm Reading' },
  { to: '/profiles', label: 'Saved Profiles' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/feedback', label: 'Feedback' },
  { to: '/account', label: 'Account' },
] as const;

const ALL_LINKS = [{ to: '/', label: 'Home' }, ...PRIMARY_LINKS, ...MORE_LINKS] as const;

export function Nav() {
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const moreRef = useRef<HTMLDetailsElement | null>(null);

  useEffect(() => {
    setMobileOpen(false);
    if (moreRef.current) {
      moreRef.current.open = false;
    }
  }, [location.pathname]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (moreRef.current?.open && !moreRef.current.contains(event.target as Node)) {
        moreRef.current.open = false;
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const closeMore = () => {
    if (moreRef.current) {
      moreRef.current.open = false;
    }
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 border-b border-gold/12 bg-void/90 backdrop-blur-md">
      <nav
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 md:px-8"
        aria-label="Main navigation"
      >
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 rounded-lg"
          aria-label="Nakshatra Canvas home"
        >
          <LogoMark size={26} className="text-gold shrink-0" />
          <span className="display whitespace-nowrap text-lg tracking-tight text-bone sm:text-xl">
            Nakshatra Canvas
          </span>
        </Link>

        <div className="hidden items-center gap-6 lg:flex">
          {PRIMARY_LINKS.map((link) => {
            const active = location.pathname === link.to;
            return (
              <Link
                key={link.to}
                to={link.to}
                className={cx(
                  'whitespace-nowrap shrink-0 text-sm transition-colors border-b pb-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70',
                  active
                    ? 'border-gold text-gold'
                    : 'border-transparent text-mute hover:border-gold/40 hover:text-bone'
                )}
                aria-current={active ? 'page' : undefined}
              >
                {link.label}
              </Link>
            );
          })}

          <details ref={moreRef} className="relative">
            <summary className="flex cursor-pointer list-none items-center gap-1 whitespace-nowrap shrink-0 text-sm text-mute transition-colors hover:text-bone [&::-webkit-details-marker]:hidden">
              <span>Explore</span>
              <ChevronDown size={14} aria-hidden="true" />
            </summary>
            <div className="absolute right-0 z-50 mt-3 grid w-56 grid-cols-1 gap-0.5 rounded-xl border border-gold/20 bg-void/95 p-1.5 shadow-2xl backdrop-blur-md">
              {MORE_LINKS.map((link) => {
                const active = location.pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    onClick={closeMore}
                    className={cx(
                      'whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors',
                      active
                        ? 'bg-gold/15 text-gold'
                        : 'text-mute hover:bg-gold/8 hover:text-bone'
                    )}
                    aria-current={active ? 'page' : undefined}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
          </details>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            to="/chart"
            className="hidden min-h-[40px] items-center justify-center whitespace-nowrap rounded-xl bg-gradient-to-r from-gold to-gold-deep px-5 py-2 text-sm font-medium text-void transition-colors hover:from-gold-light hover:to-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 sm:inline-flex"
          >
            Create Chart
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-gold/25 bg-void/80 text-bone transition-colors hover:border-gold hover:text-gold lg:hidden"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div
          id="mobile-nav-menu"
          className="mx-auto max-h-[calc(100dvh-4rem)] max-w-7xl overflow-y-auto border-t border-gold/15 bg-void/98 px-4 py-4 shadow-2xl backdrop-blur-md lg:hidden"
        >
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {ALL_LINKS.map((link) => {
              const active = location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setMobileOpen(false)}
                  className={cx(
                    'flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors',
                    active
                      ? 'bg-gold/15 text-gold font-medium'
                      : 'text-mute hover:bg-gold/8 hover:text-bone'
                  )}
                  aria-current={active ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Link
              to="/pricing"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center justify-center rounded-xl border border-gold/30 px-4 py-2 text-sm text-bone transition-colors hover:border-gold hover:text-gold"
            >
              View Pricing
            </Link>
            <Link
              to="/chart"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 text-sm font-medium text-void"
            >
              Create Chart
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

export function Footer() {
  const location = useLocation();
  return (
    <footer className="relative z-10 border-t border-gold/10 bg-void/80 backdrop-blur" role="contentinfo">
      <div className="mx-auto max-w-7xl px-4 py-10 md:px-8">
        <div className="grid gap-8 md:grid-cols-[1.1fr_1.6fr_1fr]">
          <div>
            <Link to="/" className="inline-flex items-center gap-2" aria-label="Nakshatra Canvas home">
              <LogoMark size={24} className="text-gold shrink-0" />
              <span className="display text-lg tracking-tight text-bone">Nakshatra Canvas</span>
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-mute">
              Accurate Vedic birth charts, planetary yantras, and downloadable wallpapers drawn directly from your birth time and place.
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">
              {ALL_LINKS.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className={cx(
                      'whitespace-nowrap text-xs transition-colors hover:text-gold',
                      location.pathname === link.to ? 'text-gold' : 'text-mute'
                    )}
                    aria-current={location.pathname === link.to ? 'page' : undefined}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex flex-col gap-2 md:items-end md:text-right">
            <p className="text-xs text-mute">
              Lāhiri ayanāṃśa · Whole-sign houses · Vimśottarī daśā
            </p>
            <p className="text-xs text-mute/80">
              Deterministic chart engine · Local-first privacy
            </p>
            <div className="mt-2">
              <Link
                to="/pricing"
                className="text-xs font-medium text-gold underline-offset-4 hover:underline"
              >
                Explore free tools &amp; INR pricing →
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-gold/10 pt-6 sm:flex-row">
          <p className="text-xs text-mute">
            <ClientOnly fallback={<>© 2026 Nakshatra Canvas. Vedic content compiled from classical jyotiṣa references.</>}>
              {() => <>© {new Date().getFullYear()} Nakshatra Canvas. Vedic content compiled from classical jyotiṣa references.</>}
            </ClientOnly>
          </p>
          <MotionToggle />
        </div>
      </div>
    </footer>
  );
}
