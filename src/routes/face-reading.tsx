import { createFileRoute } from '@tanstack/react-router';
import { FaceReadingStudio } from '~/components/FaceReadingStudio';
import { StudioErrorBoundary } from '~/components/StudioErrorBoundary';

export const Route = createFileRoute('/face-reading')({
  head: () => ({
    meta: [
      { title: 'Vedic Face Reading (Samudrika Śāstra) – Nakshatra Canvas' },
      {
        name: 'description',
        content:
          'On-device private face proportion reading mapped to classical Samudrika Śāstra, Vedic rāśis, and ruling grahas. Zero photo uploads.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://nakshatra-canvas.timus1666.workers.dev/face-reading' }],
  }),
  component: () => (
    <StudioErrorBoundary>
      <FaceReadingStudio />
    </StudioErrorBoundary>
  ),
});
