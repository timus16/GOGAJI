"use client";

import { useState } from "react";
import { api } from "~/lib/api-client";
import { toast, useToast } from "~/components/ui/Toast";

type FeedbackType = "bug" | "feature" | "praise" | "general";

const TYPE_LABELS: Record<FeedbackType, string> = {
  bug: "Bug",
  feature: "Feature request",
  praise: "Praise",
  general: "General",
};

export function FeedbackForm() {
  const { dismissAll } = useToast();
  const [type, setType] = useState<FeedbackType>("general");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  const pageUrl = typeof location !== "undefined" ? location.href : undefined;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    dismissAll();
    if (!subject.trim()) {
      toast.error("Missing subject", "Please enter a subject.");
      return;
    }
    if (!message.trim()) {
      toast.error("Missing message", "Please describe your feedback.");
      return;
    }
    if (rating === undefined) {
      toast.error("Missing rating", "Please rate your experience.");
      return;
    }

    setLoading(true);
    try {
      const res = await api.post("/api/feedback/submit", {
        type,
        subject: subject.trim(),
        message: message.trim(),
        rating,
        pageUrl,
      });
      const json = await res.json() as { ok?: boolean; id?: string; error?: string };
      if (res.ok && json.ok) {
        toast.success("Feedback received", "Thank you — it helps us improve.");
        setSubject("");
        setMessage("");
        setRating(undefined);
      } else {
        toast.error("Submission failed", json.error ?? "Please try again.");
      }
    } catch {
      toast.error("Error", "Could not submit feedback. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div>
        <label htmlFor="feedback-type" className="block mono text-[10px] uppercase tracking-[0.22em] text-mute mb-2">
          Type
        </label>
        <select
          id="feedback-type"
          value={type}
          onChange={(e) => setType(e.target.value as FeedbackType)}
          className="w-full px-4 py-3 rounded-xl border border-gold/30 bg-void/60 text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-60"
          disabled={loading}
        >
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="feedback-subject" className="block mono text-[10px] uppercase tracking-[0.22em] text-mute mb-2">
          Subject
        </label>
        <input
          id="feedback-subject"
          type="text"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          placeholder="What is this about?"
          required
          className="w-full px-4 py-3 rounded-xl border border-gold/30 bg-void/60 text-bone placeholder-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-60"
          disabled={loading}
        />
      </div>

      <div>
        <label htmlFor="feedback-message" className="block mono text-[10px] uppercase tracking-[0.22em] text-mute mb-2">
          Message
        </label>
        <textarea
          id="feedback-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={5}
          placeholder="Tell us more..."
          required
          className="w-full px-4 py-3 rounded-xl border border-gold/30 bg-void/60 text-bone placeholder-neutral-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:opacity-60"
          disabled={loading}
        />
      </div>

      <div>
        <label className="block mono text-[10px] uppercase tracking-[0.22em] text-mute mb-2">
          Rating
        </label>
        <div className="flex items-center gap-2" role="radiogroup" aria-label="Rating">
          {[5, 4, 3, 2, 1].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              onClick={() => setRating(value)}
              className={`mono text-[10px] rounded-lg border px-3 py-2 ${
                rating === value ? "bg-gold text-void border-gold" : "border-gold/30 text-mute hover:bg-gold/5"
              }`}
            >
              {value}
            </button>
          ))}
        </div>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="w-full px-4 py-3 rounded-xl border border-gold/30 bg-gold/10 text-gold font-medium hover:bg-gold/20 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {loading ? "Sending..." : "Send feedback"}
      </button>
    </form>
  );
}
