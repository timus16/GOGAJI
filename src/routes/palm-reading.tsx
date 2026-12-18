import { createFileRoute } from '@tanstack/react-router';
import { PalmReadingStudio } from '~/components/PalmReadingStudio';

export const Route = createFileRoute('/palm-reading')({
  component: () => <PalmReadingStudio />,
});
