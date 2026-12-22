import {
  createRootRoute,
  Outlet,
  Scripts,
  HeadContent,
} from '@tanstack/react-router';
import appCss from '~/styles/app.css?url';
import '~/styles/motion.css';
import { Nav, Footer } from '~/components/Chrome';
import { ChartProvider } from '~/components/ChartProvider';
import { MotionProvider } from '~/components/MotionPreference';
import { StudioErrorBoundary } from '~/components/StudioErrorBoundary';
import { ToastContainer } from '~/components/ui/Toast';

const RootRoute = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { name: 'theme-color', content: '#04060b' },
      { title: 'Nakshatra Canvas · Your Birth Chart as Living Art' },
      {
        name: 'description',
        content:
          'Generate your Vedic birth chart wallpaper. Nakshatra, lagna, planetary positions, dashas, and AI-powered readings.',
      },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      {
        rel: 'icon',
        type: 'image/svg+xml',
        href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 48 48' fill='none' stroke='%23c9a227' stroke-width='2.5'%3E%3Ccircle cx='24' cy='24' r='20'/%3E%3Cpath d='M24 8v16M24 24l6 4'/%3E%3Ccircle cx='24' cy='24' r='6'/%3E%3C/svg%3E",
      },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
    ],
  }),
  component: () => (
    <html lang="en" className="scroll-smooth">
      <head>
        <HeadContent />
      </head>
      <body className="grain vignette min-h-screen bg-void text-bone font-body antialiased">
        <MotionProvider>
          <ChartProvider>
            <div className="letterbox letterbox-top" aria-hidden="true" />
            <div className="letterbox letterbox-bottom" aria-hidden="true" />

            <Nav />

            <main id="main-content" className="relative z-10 pt-16 pb-24 md:pt-20 md:pb-32">
              <StudioErrorBoundary fallback={<div className="panel p-6 text-center"><p>Page failed to load. <button onClick={() => window.location.reload()}>Refresh</button></p></div>}>
                <Outlet />
              </StudioErrorBoundary>
            </main>

            <Footer />

            <Scripts />

            <ToastContainer />
          </ChartProvider>
        </MotionProvider>
      </body>
    </html>
  ),
});

export const Route = RootRoute;
