"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReviewRow } from "~/server/db";
import { ReviewCard } from "~/components/ReviewCard";
import { toast } from "~/components/ui/Toast";

interface ReviewsListProps {
  pageSize?: number;
}

export function ReviewsList({ pageSize = 20 }: ReviewsListProps) {
  const [reviews, setReviews] = useState<ReviewRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);

  const distribution = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const review of reviews) {
      counts[review.rating] = (counts[review.rating] ?? 0) + 1;
    }
    return counts;
  }, [reviews]);

  const fetchReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reviews/list?approvedOnly=true&page=${page}&pageSize=${pageSize}`);
      const json = await res.json() as {
        reviews: ReviewRow[];
        total: number;
        totalPages: number;
        page: number;
        pageSize: number;
      };
      if (!res.ok) throw new Error(json.error ?? "Failed to load reviews");
      setReviews(json.reviews);
      setTotal(json.total);
      setTotalPages(json.totalPages);
    } catch {
      toast.error("Reviews unavailable", "Could not load reviews right now.");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize]);

  useEffect(() => {
    fetchReviews();
  }, [fetchReviews]);

  const totalRatings = reviews.length;
  const average = totalRatings ? reviews.reduce((sum, review) => sum + review.rating, 0) / totalRatings : 0;

  return (
    <section className="space-y-8">
      <div className="border border-gold/20 rounded-2xl p-5 md:p-8 bg-void/40 backdrop-blur">
        <div className="grid md:grid-cols-12 gap-6">
          <div className="md:col-span-4 space-y-4">
            <div className="flex items-baseline gap-2">
              <span className="display text-3xl font-semibold text-bone">{average.toFixed(1)}</span>
              <span className="mono text-xs text-mute">/ 5</span>
            </div>
            <span className="mono text-[10px] text-mute">
              {totalRatings} {totalRatings === 1 ? "review" : "reviews"}
            </span>
            <div className="space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = distribution[star] ?? 0;
                const pct = totalRatings ? (count / totalRatings) * 100 : 0;
                return (
                  <div key={star} className="flex items-center gap-3">
                    <span className="mono text-[10px] w-8 text-neutral-400">{star}</span>
                    <div className="flex-1 h-1.5 bg-neutral-800 rounded-full overflow-hidden">
                      <div className="h-full bg-gold" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="mono text-[10px] w-16 text-mute">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="md:col-span-8 space-y-4">
            {loading && <p className="mono text-xs text-mute">Loading reviews...</p>}
            {reviews.length === 0 && !loading && (
              <p className="mono text-xs text-mute">
                No reviews yet. Be the first to share your experience.
              </p>
            )}
            {reviews.map((review) => (
              <div key={review.id}>
                <ReviewCard review={review} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <button
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            className="mono px-3 py-1.5 rounded-lg border border-gold/30 text-gold/60 hover:bg-gold/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ? Newer
          </button>
          <span className="mono text-[10px] text-mute">Page {page} of {totalPages}</span>
          <button
            disabled={page === totalPages}
            onClick={() => setPage(page + 1)}
            className="mono px-3 py-1.5 rounded-lg border border-gold/30 text-gold/60 hover:bg-gold/5 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Older ?
          </button>
        </div>
      )}
    </section>
  );
}
