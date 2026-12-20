"use client";

import type { ReviewRow } from "~/server/db";

function Star({ filled }: { filled: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      className="text-saffron-400"
      aria-hidden="true"
    >
      <path d="M12 .587l3.668 7.568 8.332 1.151-6.064 5.828 1.48 8.279-7.416-3.967-7.416 3.967 1.48-8.279-6.064-5.828 8.332-1.151z" />
    </svg>
  );
}

export interface ReviewCardProps {
  review: ReviewRow;
}

export function ReviewCard({ review }: ReviewCardProps) {
  const rating = Math.max(0, Math.min(5, review.rating));
  const filledStars = Array.from({ length: rating }, (_, i) => i);
  const emptyStars = Array.from({ length: 5 - rating }, (_, i) => i);
  const date = new Date(review.created_at).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <article className="border border-gold/20 rounded-2xl p-5 md:p-6 bg-void/40 backdrop-blur">
      <div className="flex flex-col md:flex-row md:items-start gap-4">
        <div className="flex items-center gap-1 mono text-[11px] md:text-xs">
          {filledStars.map((i) => (
            <Star key={i} filled={true} />
          ))}
          {emptyStars.map((i) => (
            <Star key={i} filled={false} />
          ))}
          <span className="ml-1 text-mute">{review.rating} / 5</span>
        </div>
        <span className="ml-auto mono text-[10px] text-mute">{date}</span>
        <h3 className="mono text-base md:text-lg text-bone">{review.title}</h3>
        <p className="mono text-sm md:text-base text-neutral-300/80 leading-relaxed">
          {review.body}
        </p>
        <div className="flex items-center gap-2 mt-3 md:mt-0">
          <span className="mono text-[10px] text-neutral-500">{review.userName}</span>
          {review.verified && (
            <span className="inline-flex items-center gap-1 mono text-[9px] text-jade">
              <span>&#10003;</span> Verified
            </span>
          )}
          <span className="px-2 py-0.5 rounded text-[10px] border border-gold/30 text-gold/60">
            {review.status}
          </span>
        </div>
      </div>
    </article>
  );
}
