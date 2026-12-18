import { createFileRoute } from '@tanstack/react-router';
import PredictionTimeline from '~/components/PredictionTimeline';

export const Route = createFileRoute('/predictions')({
  component: PredictionTimeline,
});