import { createFileRoute } from '@tanstack/react-router';
import { PalmReadingStudio } from '~/components/PalmReadingStudio';
import { StudioErrorBoundary } from '~/components/StudioErrorBoundary';

export const Route = createFileRoute('/palm-reading')({
  component: () => (
    <StudioErrorBoundary
      fallback={(
        <div className="panel p-6 text-center" role="alert">
          <p className="text-sm text-mute">The palm reading studio encountered an error.</p>
          <button type="button" className="btn btn-primary mt-4">Try again</button>
        </div>
      )}
    >
      <PalmReadingStudio />
    </StudioErrorBoundary>
  ),
});
