import React, { useMemo, useState } from 'react';
import {
  Check,
  MessageSquarePlus,
  Pencil,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import type { ClientFeedbackItem, TestimonialItem } from '../types/portfolio';
import { EditorialReveal } from './EditorialReveal';

interface ClientFeedbackSectionProps {
  testimonial: TestimonialItem;
  feedbackItems: ClientFeedbackItem[];
  isOwner?: boolean;
  onSubmitFeedback: (payload: {
    author: string;
    role: string;
    organization: string;
    projectName?: string;
    rating: number;
    quote: string;
  }) => Promise<void> | void;
  onDeleteFeedback?: (feedbackId: string) => Promise<void> | void;
  onUpdateFeaturedEndorsement?: (next: TestimonialItem) => void;
}

const INPUT_CLASS =
  'w-full px-4 py-3 text-sm bg-[#FAFAFA] dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:bg-white dark:focus:bg-[#09090B] focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors';

function renderStars(rating: number) {
  const safeRating = Math.min(5, Math.max(1, Math.round(rating)));
  return (
    <div
      className="inline-flex items-center gap-0.5 text-amber-500 dark:text-amber-400"
      aria-label={`${safeRating} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`w-3.5 h-3.5 ${
            star <= safeRating
              ? 'fill-current'
              : 'text-zinc-300 dark:text-zinc-700'
          }`}
        />
      ))}
    </div>
  );
}

export const ClientFeedbackSection: React.FC<ClientFeedbackSectionProps> = ({
  testimonial,
  feedbackItems,
  isOwner = false,
  onSubmitFeedback,
  onDeleteFeedback,
  onUpdateFeaturedEndorsement,
}) => {
  const [showForm, setShowForm] = useState(false);
  const [author, setAuthor] = useState('');
  const [role, setRole] = useState('');
  const [organization, setOrganization] = useState('');
  const [projectName, setProjectName] = useState('');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);

  // Owner inline editor state for the Featured Client Endorsement
  const [editingFeatured, setEditingFeatured] = useState(false);
  const [draftFeatured, setDraftFeatured] =
    useState<TestimonialItem>(testimonial);

  const hasFeatured = Boolean(testimonial.quote.trim() && testimonial.author.trim());
  const totalReviews = (hasFeatured ? 1 : 0) + feedbackItems.length;

  const averageRating = useMemo(() => {
    const ratings: number[] = [];
    if (hasFeatured) ratings.push(5);
    for (const item of feedbackItems) {
      ratings.push(item.rating);
    }
    if (ratings.length === 0) return '5.0';
    const avg = ratings.reduce((sum, val) => sum + val, 0) / ratings.length;
    return avg.toFixed(1);
  }, [hasFeatured, feedbackItems]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!author.trim() || !role.trim() || !organization.trim()) {
      setError('Please enter your name, role, and company or organization.');
      return;
    }

    if (quote.trim().length < 5) {
      setError('Please share at least a short sentence of feedback (5+ characters).');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitFeedback({
        author: author.trim(),
        role: role.trim(),
        organization: organization.trim(),
        projectName: projectName.trim() || undefined,
        rating,
        quote: quote.trim(),
      });
      setAuthor('');
      setRole('');
      setOrganization('');
      setProjectName('');
      setRating(5);
      setQuote('');
      setShowForm(false);
      setSubmittedNotice(true);
      window.setTimeout(() => setSubmittedNotice(false), 5000);
    } catch {
      setError('Unable to publish your feedback right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartEditFeatured = () => {
    setDraftFeatured(testimonial);
    setEditingFeatured(true);
  };

  const handleSaveFeatured = (event: React.FormEvent) => {
    event.preventDefault();
    if (!onUpdateFeaturedEndorsement) return;
    onUpdateFeaturedEndorsement({
      quote: draftFeatured.quote.trim(),
      author: draftFeatured.author.trim(),
      role: draftFeatured.role.trim(),
      organization: draftFeatured.organization.trim(),
    });
    setEditingFeatured(false);
  };

  return (
    <section
      id="feedback"
      className="py-20 lg:py-28 border-t border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-[#121317]/80 backdrop-blur-md scroll-mt-16"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left Column: Summary & CTA */}
          <div className="lg:col-span-4 space-y-5">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Client Feedback <span className="mx-1.5" aria-hidden="true">·</span>{' '}
              <span className="font-mono tabular-nums">
                {totalReviews} {totalReviews === 1 ? 'Review' : 'Reviews'}
              </span>
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
              Endorsements &amp; client feedback.
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Verified partner endorsements and project feedback from teams we
              have shipped production software with.
            </p>

            <div className="flex items-center gap-3 pt-1">
              {renderStars(5)}
              <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400 tabular-nums">
                {averageRating} / 5.0 average
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  setShowForm((prev) => !prev);
                  setError(null);
                }}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors duration-200 whitespace-nowrap cursor-pointer"
              >
                <MessageSquarePlus className="w-4 h-4" />
                <span>{showForm ? 'Close Feedback Form' : 'Add Client Feedback'}</span>
              </button>

              {isOwner && onUpdateFeaturedEndorsement && (
                <button
                  type="button"
                  onClick={
                    editingFeatured
                      ? () => setEditingFeatured(false)
                      : handleStartEditFeatured
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-white/90 dark:bg-[#121317]/90 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-[#111214] dark:hover:text-white transition-colors duration-200 whitespace-nowrap cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>
                    {editingFeatured ? 'Cancel Edit' : 'Edit Endorsement'}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Right Column: Feedback Form + Featured Endorsement + Client Reviews */}
          <div className="lg:col-span-8 space-y-6">
            {submittedNotice && (
              <div
                role="status"
                className="flex items-center gap-2 px-4 py-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-sm font-medium text-emerald-700 dark:text-emerald-300"
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>Thank you — your client feedback has been added below.</span>
              </div>
            )}

            {/* Add Client Feedback Form */}
            {showForm && (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="bg-white dark:bg-[#121317] border border-[#2563EB]/40 dark:border-blue-500/40 rounded-2xl p-6 sm:p-8 space-y-5 shadow-[0_12px_36px_-22px_rgba(17,18,20,0.12)] dark:shadow-[0_20px_48px_-24px_rgba(0,0,0,0.75)]"
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-lg font-semibold text-[#111214] dark:text-zinc-100">
                      Share Client Feedback
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Your endorsement will appear directly in the Client Feedback
                      section.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="text-xs font-medium text-zinc-500 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                {/* Rating Selector */}
                <div className="space-y-2">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300 block">
                    Rating
                  </span>
                  <div
                    role="radiogroup"
                    aria-label="Client rating"
                    className="inline-flex items-center gap-1.5"
                  >
                    {[1, 2, 3, 4, 5].map((value) => {
                      const active = value <= rating;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={rating === value}
                          aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
                          onClick={() => setRating(value)}
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            active
                              ? 'border-amber-400/60 bg-amber-50 dark:bg-amber-950/30 text-amber-500 dark:text-amber-400'
                              : 'border-zinc-200 dark:border-zinc-800 text-zinc-300 dark:text-zinc-700 hover:text-amber-400'
                          }`}
                        >
                          <Star
                            className={`w-4 h-4 ${active ? 'fill-current' : ''}`}
                          />
                        </button>
                      );
                    })}
                    <span className="ml-2 text-xs font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {rating}/5
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Your Name *
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="Ananya Verma"
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Role / Title *
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={role}
                      onChange={(e) => setRole(e.target.value)}
                      placeholder="VP of Product"
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Company / Organization *
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="FinStack Labs"
                      className={INPUT_CLASS}
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Project / Engagement (optional)
                    </span>
                    <input
                      type="text"
                      maxLength={140}
                      value={projectName}
                      onChange={(e) => setProjectName(e.target.value)}
                      placeholder="Treasury Portal / Web App"
                      className={INPUT_CLASS}
                    />
                  </label>
                </div>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Your Feedback / Endorsement *
                  </span>
                  <textarea
                    rows={3}
                    required
                    maxLength={1200}
                    value={quote}
                    onChange={(e) => setQuote(e.target.value)}
                    placeholder="Share how working together impacted your product, delivery speed, or engineering quality..."
                    className={INPUT_CLASS}
                  />
                </label>

                {error && (
                  <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors duration-200 whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    <span>{submitting ? 'Publishing...' : 'Submit Feedback'}</span>
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}

            {/* Owner Inline Edit Featured Endorsement */}
            {isOwner && editingFeatured && (
              <form
                onSubmit={handleSaveFeatured}
                className="bg-white dark:bg-[#121317] border border-[#2563EB]/40 dark:border-blue-500/40 rounded-2xl p-6 sm:p-8 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-[#111214] dark:text-zinc-100">
                    Edit Featured Client Endorsement
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingFeatured(false)}
                    className="text-xs font-medium text-zinc-500 hover:text-[#111214] dark:hover:text-zinc-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>

                <textarea
                  rows={3}
                  value={draftFeatured.quote}
                  onChange={(e) =>
                    setDraftFeatured({ ...draftFeatured, quote: e.target.value })
                  }
                  placeholder="Client endorsement quote..."
                  className={INPUT_CLASS}
                />

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={draftFeatured.author}
                    onChange={(e) =>
                      setDraftFeatured({ ...draftFeatured, author: e.target.value })
                    }
                    placeholder="Client name"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={draftFeatured.role}
                    onChange={(e) =>
                      setDraftFeatured({ ...draftFeatured, role: e.target.value })
                    }
                    placeholder="Client role"
                    className={INPUT_CLASS}
                  />
                  <input
                    type="text"
                    value={draftFeatured.organization}
                    onChange={(e) =>
                      setDraftFeatured({
                        ...draftFeatured,
                        organization: e.target.value,
                      })
                    }
                    placeholder="Organization"
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors duration-200 cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Save Featured Endorsement</span>
                  </button>
                </div>
              </form>
            )}

            {/* Featured Client Endorsement Card */}
            {hasFeatured && (
              <EditorialReveal>
                <figure className="bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-7 sm:p-9 shadow-[0_12px_36px_-22px_rgba(17,18,20,0.12)] dark:shadow-[0_20px_48px_-24px_rgba(0,0,0,0.75)] space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-medium text-[#2563EB] dark:text-blue-400">
                      Featured Client Endorsement
                    </span>
                    {renderStars(5)}
                  </div>

                  <blockquote className="font-display text-lg sm:text-xl font-medium leading-snug tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
                    “{testimonial.quote}”
                  </blockquote>

                  <figcaption className="text-sm text-zinc-600 dark:text-zinc-400 pt-2 border-t border-zinc-100 dark:border-zinc-800/80">
                    <span className="font-semibold text-[#111214] dark:text-zinc-100">
                      {testimonial.author}
                    </span>
                    <span
                      className="mx-2 text-zinc-300 dark:text-zinc-700"
                      aria-hidden="true"
                    >
                      ·
                    </span>
                    <span>
                      {testimonial.role}, {testimonial.organization}
                    </span>
                  </figcaption>
                </figure>
              </EditorialReveal>
            )}

            {/* Submitted Client Feedback Entries */}
            {feedbackItems.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {feedbackItems.map((item) => (
                  <article
                    key={item.id}
                    className="bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 flex flex-col justify-between gap-4 shadow-[0_8px_24px_-18px_rgba(17,18,20,0.1)] dark:shadow-[0_16px_36px_-22px_rgba(0,0,0,0.7)]"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        {renderStars(item.rating)}
                        <div className="flex items-center gap-2">
                          {item.submittedAt && (
                            <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                              {item.submittedAt}
                            </span>
                          )}
                          {isOwner && onDeleteFeedback && (
                            <button
                              type="button"
                              onClick={() => onDeleteFeedback(item.id)}
                              aria-label={`Remove feedback from ${item.author}`}
                              className="p-1 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {item.projectName && (
                        <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400">
                          {item.projectName}
                        </p>
                      )}

                      <blockquote className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                        “{item.quote}”
                      </blockquote>
                    </div>

                    <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80 text-xs text-zinc-500 dark:text-zinc-400">
                      <div className="text-sm font-semibold text-[#111214] dark:text-zinc-100">
                        {item.author}
                      </div>
                      <div>
                        {item.role}, {item.organization}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
