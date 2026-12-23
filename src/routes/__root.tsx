import {
  createRootRoute,
  Outlet,
  Scripts,
  HeadContent,
} from '@tanstack/react-router';
import appCss from '~/styles/app.css?url';
import '~/styles/motion.css';
import { Nav, Footer, RegionalModeBar } from '~/components/Chrome';
import { ChartProvider } from '~/components/ChartProvider';
import { RegionalProvider } from '~/components/RegionalProvider';
import { LanguageProvider } from '~/components/LanguageProvider';
import { MotionProvider } from '~/components/MotionPreference';
import { AuthProvider } from '~/hooks/useAuth';
import { StudioErrorBoundary } from '~/components/StudioErrorBoundary';
import { ToastContainer } from '~/components/ui/Toast';

const SITE_URL = 'https://nakshatra-canvas.timus1666.workers.dev';
const SITE_NAME = 'Nakshatra Canvas';
const DEFAULT_TITLE = 'Nakshatra Canvas – Vedic Kundli & Wallpaper Studio';
const DEFAULT_DESCRIPTION =
  'Create accurate Vedic birth charts, nakshatra wallpapers, Vimśottarī daśā timelines, rashifal, and Aṣṭakūṭa matches with Lāhiri ayanāṃśa precision.';
const OG_IMAGE_URL = `${SITE_URL}/og-banner.jpg`;

const googleVerification =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_SITE_VERIFICATION) ||
  (typeof process !== 'undefined' && process.env?.GOOGLE_SITE_VERIFICATION) ||
  '';

const SCHEMA_JSON_LD = JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icons/icon.svg`,
      sameAs: [],
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE_URL}/#webapp`,
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: 'LifestyleApplication',
      operatingSystem: 'All',
      description: DEFAULT_DESCRIPTION,
      image: OG_IMAGE_URL,
      offers: [
        {
          '@type': 'Offer',
          name: 'Free Explorer',
          price: '0',
          priceCurrency: 'INR',
        },
        {
          '@type': 'Offer',
          name: 'Single Wallpaper',
          price: '99',
          priceCurrency: 'INR',
        },
        {
          '@type': 'Offer',
          name: 'Child Glassmorphism Wallpaper',
          price: '199',
          priceCurrency: 'INR',
        },
        {
          '@type': 'Offer',
          name: 'Premium Yantra Wallpaper',
          price: '199',
          priceCurrency: 'INR',
        },
        {
          '@type': 'Offer',
          name: 'Deity & Bija Mantra Wallpaper',
          price: '199',
          priceCurrency: 'INR',
        },
        {
          '@type': 'Offer',
          name: 'Regional Vedic Calculation Pack',
          price: '299',
          priceCurrency: 'INR',
        },
      ],
      provider: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'How does Nakshatra Canvas calculate my Vedic birth chart?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Nakshatra Canvas uses a deterministic astronomy engine with Lāhiri ayanāṃśa, whole-sign houses, and Vimśottarī daśā computed directly from your exact birth date, time, and coordinates.',
          },
        },
        {
          '@type': 'Question',
          name: 'Is Nakshatra Canvas free to use?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Birth charts, SVG kundli wheels, Vimśottarī daśā, monthly rashifal, live sky transits, Aṣṭakūṭa matchmaking, and the Nakshatra Atlas are free. One-time HD wallpapers start at ₹99 and Child Glassmorphism or Yantra editions are ₹199.',
          },
        },
        {
          '@type': 'Question',
          name: 'Is my birth data kept private?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Yes. Deterministic chart calculations and standard wallpaper previews run locally in your browser. Birth details are only sent to the server if you opt into AI readings or purchase a saved HD wallpaper.',
          },
        },
        {
          '@type': 'Question',
          name: 'What regional Vedic astrology systems are supported?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Nakshatra Canvas supports Standard Vedic, Tamil Jathaka, Bengali, Malayalam, North Indian (KP), and South Indian regional calculations and scripts.',
          },
        },
      ],
    },
  ],
});

const RootRoute = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#04060b' },
      { title: DEFAULT_TITLE },
      { name: 'description', content: DEFAULT_DESCRIPTION },
      { name: 'robots', content: 'index, follow, max-image-preview:large, max-snippet:-1' },
      { name: 'author', content: SITE_NAME },
      {
        name: 'keywords',
        content:
          'Vedic birth chart, kundli wallpaper, nakshatra wallpaper, Lahiri ayanamsa, Vimshottari dasha, Ashtakuta match, daily rashifal, Sri Yantra wallpaper',
      },
      ...(googleVerification
        ? [{ name: 'google-site-verification', content: googleVerification }]
        : []),
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:locale', content: 'en_IN' },
      { property: 'og:url', content: SITE_URL },
      { property: 'og:title', content: DEFAULT_TITLE },
      { property: 'og:description', content: DEFAULT_DESCRIPTION },
      { property: 'og:image', content: OG_IMAGE_URL },
      { property: 'og:image:alt', content: 'Beaten gold Sri Yantra and nakshatra rings on dark obsidian' },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: DEFAULT_TITLE },
      { name: 'twitter:description', content: DEFAULT_DESCRIPTION },
      { name: 'twitter:image', content: OG_IMAGE_URL },
    ],
    links: [
      { rel: 'canonical', href: SITE_URL },
      { rel: 'manifest', href: '/manifest.json' },
      { rel: 'stylesheet', href: appCss },
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32' fill='none' stroke='%23e8c06a' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect width='32' height='32' rx='7' fill='%2306080f' stroke='none'/%3E%3Cline x1='16' y1='6.5' x2='16' y2='25.5'/%3E%3Cpath d='M10.5 9.5 C10.5 14 13.5 15.2 16 15.2 C18.5 15.2 21.5 14 21.5 9.5'/%3E%3Cpath d='M12.2 20.5 C14 19.6 18 19.6 19.8 20.5 L12.2 24.5 C14 23.6 18 23.6 19.8 24.5 Z' stroke-width='1.3'/%3E%3Ccircle cx='16' cy='16' r='1.4' fill='%23fff0be' stroke='none'/%3E%3C/svg%3E",
      },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap',
      },
    ],
  }),
  component: () => (
    <html lang="en" className="scroll-smooth">
      <head>
        <HeadContent />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: SCHEMA_JSON_LD }}
        />
      </head>
      <body className="grain vignette min-h-screen bg-void text-bone font-body antialiased overflow-x-clip">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-lg focus:bg-gold focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-void"
        >
          Skip to main content
        </a>
        <MotionProvider>
          <AuthProvider>
            <LanguageProvider>
              <RegionalProvider>
                <ChartProvider>
                  <div className="letterbox letterbox-top" aria-hidden="true" />
                  <div className="letterbox letterbox-bottom" aria-hidden="true" />

                  <Nav />

                  <main id="main-content" className="relative z-10 pt-16 pb-20 md:pt-20 md:pb-28">
                    <RegionalModeBar />
                    <StudioErrorBoundary fallback={<div className="panel p-6 text-center"><p>Page failed to load. <button onClick={() => window.location.reload()}>Refresh</button></p></div>}>
                      <Outlet />
                    </StudioErrorBoundary>
                  </main>

                  <Footer />

                  <Scripts />

                  <ToastContainer />
                </ChartProvider>
              </RegionalProvider>
            </LanguageProvider>
          </AuthProvider>
        </MotionProvider>
      </body>
    </html>
  ),
});

export const Route = RootRoute;
