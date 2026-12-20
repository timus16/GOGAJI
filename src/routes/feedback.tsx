import { createFileRoute } from '@tanstack/react-router';
import { Reveal, Chapter } from '~/lib/ui';
import { FeedbackForm } from '~/components/FeedbackForm';
import { ReviewsList } from '~/components/ReviewsList';

export const Route = createFileRoute('/feedback')({
  component: FeedbackPage,
});

function FeedbackPage() {
  return (
    <>
      <div className="mx-auto max-w-6xl px-4 md:px-8 py-8 md:py-16">
        <Reveal>
          <Chapter index="06" title="Feedback" sub="Found a bug? Have a feature idea? Just want to say thanks? Share your feedback, and see what the community is saying." accent="text-gold" />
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
