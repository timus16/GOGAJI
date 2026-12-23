import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from '@tanstack/react-router';
import { ChevronDown, Globe, Menu, User, X } from 'lucide-react';
import { cx } from '~/lib/ui';
import { ClientOnly } from '~/components/ui/ClientOnly';
import { MotionToggle } from '~/components/MotionPreference';
import { useRegional } from '~/components/RegionalProvider';
import { useLanguage } from '~/components/LanguageProvider';
import { useAuth } from '~/hooks/useAuth';
import { LANGUAGE_OPTIONS, type TranslationKey } from '~/lib/i18n';

/**
 * Original symbolic mark inspired by Trishūl poise & Damru cosmic rhythm
 * inside a serene celestial ring — crisp stroke-only vector geometry at any size.
 */
export function LogoMark({ className = '', size = 36 }: { className?: string; size?: number }) {
  return (
    <svg
      viewBox="0 0 48 48"
      width={size}
      height={size}
      className={cx('block', className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* Celestial frame */}
      <circle cx="24" cy="24" r="20" strokeWidth="1.4" strokeOpacity="0.6" />
      {/* Central axis spire (Suṣumṇā balance) */}
      <line x1="24" y1="8.5" x2="24" y2="39" />
      <path d="M21.2 12.2 L24 7.5 L26.8 12.2" strokeWidth="1.7" />
      {/* Curved symmetrical side prongs (Trishūl silhouette, abstract) */}
      <path d="M13.5 14.2 C13.5 22 18.6 24.4 24 24.4 C29.4 24.4 34.5 22 34.5 14.2" />
      {/* Abstract Damru hourglass resonance motif */}
      <path
        d="M17.5 31.2 C20.6 29.8 27.4 29.8 30.5 31.2 L17.5 37.8 C20.6 36.4 27.4 36.4 30.5 37.8 Z"
        strokeWidth="1.6"
        fill="currentColor"
        fillOpacity="0.14"
      />
      {/* Central bindu point */}
      <circle cx="24" cy="24.4" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

const PRIMARY_LINKS: readonly { to: string; key: TranslationKey }[] = [
  { to: '/chart', key: 'nav.chart' },
  { to: '/canvas', key: 'nav.wheel' },
  { to: '/dasha', key: 'nav.dasha' },
  { to: '/rashifal', key: 'nav.rashifal' },
  { to: '/pricing', key: 'nav.pricing' },
];

const MORE_LINKS: readonly { to: string; key: TranslationKey }[] = [
  { to: '/master-engine', key: 'nav.masterEngine' },
  { to: '/deity-wallpaper', key: 'nav.deityMantra' },
  { to: '/live-lockscreen', key: 'nav.liveLockscreen' },
  { to: '/regional', key: 'nav.regional' },
  { to: '/jyotisha-chat', key: 'nav.jyotishaChat' },
  { to: '/child-wallpaper', key: 'nav.childWallpaper' },
  { to: '/sky', key: 'nav.sky' },
  { to: '/match', key: 'nav.match' },
  { to: '/atlas', key: 'nav.atlas' },
  { to: '/predictions', key: 'nav.predictions' },
  { to: '/face-reading', key: 'nav.faceReading' },
  { to: '/palm-reading', key: 'nav.palmReading' },
  { to: '/profiles', key: 'nav.profiles' },
  { to: '/gallery', key: 'nav.gallery' },
  { to: '/feedback', key: 'nav.feedback' },
  { to: '/account', key: 'nav.account' },
];

const ALL_LINKS: readonly { to: string; key: TranslationKey }[] = [
  { to: '/', key: 'nav.home' },
  ...PRIMARY_LINKS,
  ...MORE_LINKS,
];

export function Nav() {
  const location = useLocation();
  const { lang, setLang, t } = useLanguage();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const moreRef = useRef<HTMLDetailsElement | null>(null);
  const langRef = useRef<HTMLDetailsElement | null>(null);

  const activeLangMeta = LANGUAGE_OPTIONS.find((o) => o.id === lang) ?? LANGUAGE_OPTIONS[0];

  useEffect(() => {
    setMobileOpen(false);
    if (moreRef.current) moreRef.current.open = false;
    if (langRef.current) langRef.current.open = false;
  }, [location.pathname]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (moreRef.current?.open && !moreRef.current.contains(event.target as Node)) {
        moreRef.current.open = false;
      }
      if (langRef.current?.open && !langRef.current.contains(event.target as Node)) {
        langRef.current.open = false;
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const closeMore = () => {
    if (moreRef.current) moreRef.current.open = false;
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-40 border-b border-gold/12 bg-void/95 backdrop-blur-md">
      <nav
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 md:px-8"
        aria-label="Main navigation"
      >
        <Link
          to="/"
          className="flex shrink-0 items-center gap-2.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/70 rounded-lg"
          aria-label="Nakshatra Canvas home"
        >
          <LogoMark size={28} className="text-gold shrink-0" />
          <span className="display whitespace-nowrap text-base tracking-tight text-bone sm:text-xl">
            Nakshatra Canvas
          </span>
        </Link>

        <div className="hidden items-center gap-5 lg:flex">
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
                {t(link.key)}
              </Link>
            );
          })}

          <details ref={moreRef} className="relative">
            <summary className="flex cursor-pointer list-none items-center gap-1 whitespace-nowrap shrink-0 text-sm text-mute transition-colors hover:text-bone [&::-webkit-details-marker]:hidden">
              <span>{t('nav.explore')}</span>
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
                    {t(link.key)}
                  </Link>
                );
              })}
            </div>
          </details>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <details ref={langRef} className="relative">
            <summary
              aria-label={`Language: ${activeLangMeta.nativeLabel}`}
              className="flex min-h-[38px] cursor-pointer list-none items-center gap-1.5 whitespace-nowrap rounded-xl border border-gold/25 bg-void/80 px-2.5 text-xs text-bone transition-colors hover:border-gold/50 hover:text-gold [&::-webkit-details-marker]:hidden"
            >
              <Globe size={13} className="text-gold shrink-0" aria-hidden="true" />
              <span>{activeLangMeta.shortLabel}</span>
            </summary>
            <div className="absolute right-0 z-50 mt-2 w-40 rounded-xl border border-gold/25 bg-void/98 p-1 shadow-2xl backdrop-blur-md">
              {LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLang(opt.id);
                    if (langRef.current) langRef.current.open = false;
                  }}
                  className={cx(
                    'flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-xs transition-colors',
                    lang === opt.id
                      ? 'bg-gold/15 text-gold font-medium'
                      : 'text-mute hover:bg-gold/8 hover:text-bone'
                  )}
                >
                  <span>{opt.nativeLabel}</span>
                  <span className="text-[10px] opacity-70">{opt.shortLabel}</span>
                </button>
              ))}
            </div>
          </details>

          <Link
            to="/account"
            className="hidden min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-xl border border-gold/25 bg-void/80 px-3 text-xs font-medium text-bone transition-colors hover:border-gold/60 hover:text-gold sm:inline-flex"
            aria-label={user ? `Account (${user.email})` : 'Sign in or create free account'}
          >
            <User size={13} className="text-gold shrink-0" aria-hidden="true" />
            <span>{user ? user.email.split('@')[0].slice(0, 12) : 'Sign in'}</span>
          </Link>

          <Link
            to="/chart"
            className="hidden min-h-[40px] items-center justify-center whitespace-nowrap rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 text-sm font-medium text-void transition-colors hover:from-gold-light hover:to-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/80 sm:inline-flex"
          >
            {t('nav.createChart')}
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-menu"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-gold/25 bg-void/80 text-bone transition-colors hover:border-gold hover:text-gold lg:hidden"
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
                  {t(link.key)}
                </Link>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Link
              to="/account"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-gold/30 px-4 py-2 text-sm text-bone transition-colors hover:border-gold hover:text-gold"
            >
              <User size={14} className="text-gold" aria-hidden="true" />
              <span>{user ? 'Account' : 'Sign in (Free)'}</span>
            </Link>
            <Link
              to="/chart"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center justify-center rounded-xl bg-gradient-to-r from-gold to-gold-deep px-4 py-2 text-sm font-medium text-void"
            >
              {t('nav.createChart')}
            </Link>
          </div>
        </div>
      )}

    </header>
  );
}

export function RegionalModeBar() {
  const { isCustom, tradition, setRegionalEnabled } = useRegional();
  const { t } = useLanguage();
  if (!isCustom) return null;
  return (
    <div className="mb-3 -mt-0 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 border-b border-gold/15 bg-gold/[0.08] px-4 py-1.5 text-center text-[11px] leading-snug text-bone/90 md:-mt-4 md:mb-5">
      <span>
        {t('region.activePrefix')} <strong className="text-gold">{tradition.state}</strong> ({tradition.language} · {tradition.reckoning} · {tradition.samvatEra})
      </span>
      <span className="inline-flex items-center gap-2.5">
        <Link to="/regional" className="text-gold underline underline-offset-2 hover:text-bone">
          {t('region.change')}
        </Link>
        <button
          type="button"
          onClick={() => setRegionalEnabled(false)}
          className="text-mute underline underline-offset-2 hover:text-bone"
        >
          Turn off
        </button>
      </span>
    </div>
  );
}

export function Footer() {
  const location = useLocation();
  const { t } = useLanguage();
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
              {t('footer.tagline')}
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
                    {t(link.key)}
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
                {t('footer.cta')}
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
