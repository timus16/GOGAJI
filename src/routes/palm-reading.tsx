import { createFileRoute } from '@tanstack/react-router';
import { PalmReadingStudio } from '~/components/PalmReadingStudio';
import { StudioErrorBoundary } from '~/components/StudioErrorBoundary';

export const Route = createFileRoute('/palm-reading')({
  head: () => ({
    meta: [
      { title: 'Vedic Palm Reading (Hasta Sāmudrika) – Nakshatra Canvas' },
      {
        name: 'description',
        content:
          'On-device private palm reading mapping Āyu, Mastiṣka, Hṛdaya, and Bhāgya Rekhās and Navagraha mounts. Left & right hand support, zero uploads.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://nakshatra-canvas.timus1666.workers.dev/palm-reading' }],
  }),
  component: () => (
    <StudioErrorBoundary>
      <PalmReadingStudio />
    </StudioErrorBoundary>
  ),
});
