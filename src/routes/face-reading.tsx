import { createFileRoute } from '@tanstack/react-router';
import { FaceReadingStudio } from '~/components/FaceReadingStudio';

export const Route = createFileRoute('/face-reading')({
  component: () => <FaceReadingStudio />,
});
