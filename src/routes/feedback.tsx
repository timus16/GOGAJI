import { createFileRoute } from '@tanstack/react-router';
import { Reveal, Chapter } from '~/lib/ui';
import { FeedbackForm } from '~/components/FeedbackForm';
import { ReviewsList } from '~/components/ReviewsList';

export const Route = createFileRoute('/feedback')({
  head: () => ({
    meta: [
      { title: 'Feedback & Reviews – Nakshatra Canvas' },
      {
        name: 'description',
        content:
          'Read community reviews and share feedback, feature ideas, or bug reports for Nakshatra Canvas.',
      },
    ],
    links: [{ rel: 'canonical', href: 'https://nakshatra-canvas.timus1666.workers.dev/feedback' }],
  }),
  component: FeedbackPage,
});

function FeedbackPage() {
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 md:px-8 py-8 md:py-16">
        <Reveal>
          <Chapter as="h1" index="06" title="Feedback & Reviews" sub="Found a bug, have a feature idea, or want to share your experience? Send us a note and browse community reviews." accent="text-gold" />
        </Reveal>

        <div className="grid gap-6 md:grid-cols-12">
          <div className="md:col-span-5 space-y-6">
            <FeedbackForm />
          </div>
          <div className="md:col-span-7">
            <ReviewsList pageSize={20} />
          </div>
        </div>
      </div>
    </>
  );
}
