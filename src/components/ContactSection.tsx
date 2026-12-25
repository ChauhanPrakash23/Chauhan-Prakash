import React, { useState } from 'react';
import { ArrowUpRight, Check, Copy, Phone, Plus, Send, ShieldCheck } from 'lucide-react';
import type {
  ContactInquiry,
  CustomLinkItem,
  SocialLinks,
} from '../types/portfolio';

interface ContactSectionProps {
  email: string;
  phone: string;
  availability: string;
  location: string;
  socials: SocialLinks;
  customLinks: CustomLinkItem[];
  inquiries: ContactInquiry[];
  isOwner?: boolean;
  onSubmitInquiry: (
    inquiry: Omit<ContactInquiry, 'id' | 'submittedAt'> & {
      source?: 'chatbot' | 'contact-form';
      chatContext?: string;
    }
  ) => Promise<void> | void;
  onEditLinks?: () => void;
  onOpenReplyManager?: (inquiryId?: string) => void;
}

const SCOPE_OPTIONS = [
  'Full-Stack Web App',
  'Frontend Architecture',
  'Backend & APIs',
  'Technical Advisory',
];
const CUSTOM_SCOPE_OPTION = '__custom__';

export const ContactSection: React.FC<ContactSectionProps> = ({
  email,
  phone,
  availability,
  location,
  socials,
  customLinks,
  inquiries,
  isOwner = false,
  onSubmitInquiry,
  onEditLinks,
  onOpenReplyManager,
}) => {
  const [copiedField, setCopiedField] = useState<'email' | 'phone' | null>(null);
  const [name, setName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [scopeOptions, setScopeOptions] = useState<string[]>(SCOPE_OPTIONS);
  const [scope, setScope] = useState(SCOPE_OPTIONS[0]);
  const [customScopeInput, setCustomScopeInput] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleAddCustomScope = () => {
    const cleaned = customScopeInput.trim().slice(0, 80);
    if (!cleaned) return;
    const existing = scopeOptions.find(
      (opt) => opt.toLowerCase() === cleaned.toLowerCase()
    );
    if (existing) {
      setScope(existing);
    } else {
      setScopeOptions((prev) => [...prev, cleaned]);
      setScope(cleaned);
    }
    setCustomScopeInput('');
    setError(null);
  };

  const handleCopy = async (field: 'email' | 'phone', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => setCopiedField(null), 2200);
    } catch {
      setCopiedField(null);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!name.trim() || !senderEmail.trim() || !message.trim()) {
      setError('Please complete your name, email, and project summary.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    const resolvedScope =
      scope === CUSTOM_SCOPE_OPTION ? customScopeInput.trim().slice(0, 80) : scope;
    if (!resolvedScope) {
      setError('Please enter a custom engagement scope or choose an option above.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitInquiry({
        name: name.trim(),
        email: senderEmail.trim(),
        scope: resolvedScope,
        message: message.trim(),
        source: 'contact-form',
      });
      if (
        scope === CUSTOM_SCOPE_OPTION &&
        !scopeOptions.some((opt) => opt.toLowerCase() === resolvedScope.toLowerCase())
      ) {
        setScopeOptions((prev) => [...prev, resolvedScope]);
      }
      setName('');
      setSenderEmail('');
      setMessage('');
      setCustomScopeInput('');
      setSubmitted(true);
    } catch {
      setError('Unable to send your inquiry right now. Please try emailing directly.');
    } finally {
      setSubmitting(false);
    }
  };

  const socialEntries = [
    { label: 'GitHub', href: socials.github },
    { label: 'LinkedIn', href: socials.linkedin },
    { label: 'Dribbble', href: socials.dribbble },
    { label: 'X / Twitter', href: socials.twitter },
    ...customLinks
      .filter((item) => item.label.trim() && item.url.trim())
      .map((item) => ({ label: item.label.trim(), href: item.url.trim() })),
  ].filter((item) => Boolean(item.href));

  const cleanTelHref = phone.replace(/[^\d+]/g, '');

  return (
    <section
      id="contact"
      className="py-20 lg:py-28 border-t border-zinc-200 dark:border-zinc-800 scroll-mt-16"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          {/* Left column: Availability & Direct Email */}
          <div className="lg:col-span-5 space-y-8">
            <div className="space-y-4">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Contact <span className="mx-1.5" aria-hidden="true">·</span> {location}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
                Start a conversation about your next web project.
              </h2>
              <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {availability}. Share a brief note on your timeline and goals—I
                respond to every inquiry within two business days.
              </p>
            </div>

            <div className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <div className="space-y-2">
                <div className="text-xs text-zinc-500 dark:text-zinc-400">Direct email</div>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={`mailto:${email}`}
                    className="font-display text-xl font-semibold text-[#111214] dark:text-zinc-100 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors"
                  >
                    {email}
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy('email', email)}
                    className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-white/90 dark:bg-[#121317]/90 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-[#111214] dark:hover:text-white transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedField === 'email' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Email</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {phone.trim() && (
                <div className="space-y-2 pt-3 border-t border-zinc-200/70 dark:border-zinc-800/70">
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">Mobile / Phone</div>
                  <div className="flex flex-wrap items-center gap-3">
                    <a
                      href={`tel:${cleanTelHref}`}
                      className="inline-flex items-center gap-2 font-mono text-lg font-semibold text-[#111214] dark:text-zinc-100 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors tabular-nums"
                    >
                      <Phone className="w-4 h-4 text-zinc-400 dark:text-zinc-500" />
                      <span>{phone}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => handleCopy('phone', phone)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-white/90 dark:bg-[#121317]/90 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-[#111214] dark:hover:text-white transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedField === 'phone' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Number</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-4 border-t border-zinc-200 dark:border-zinc-800">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs text-zinc-500 dark:text-zinc-400">
                  Links & Profiles
                </div>
                {onEditLinks && (
                  <button
                    type="button"
                    onClick={onEditLinks}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:text-[#111214] dark:hover:text-zinc-100 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Link / Number</span>
                  </button>
                )}
              </div>
              {socialEntries.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5">
                  {socialEntries.map((item, idx) => (
                    <a
                      key={`${item.label}-${idx}`}
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap"
                    >
                      <span>{item.label}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  ))}
                </div>
              )}
            </div>

            {isOwner && (
              <div className="pt-4 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                {(() => {
                  const pendingCount = inquiries.filter(
                    (i) => i.replyStatus !== 'sent' && i.replyStatus !== 'rejected'
                  ).length;
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        <span>Private Owner Inbox ({inquiries.length})</span>
                        {pendingCount > 0 && (
                          <span className="inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono font-semibold rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 tabular-nums">
                            {pendingCount} pending
                          </span>
                        )}
                      </div>
                      {onOpenReplyManager && (
                        <button
                          type="button"
                          onClick={() => onOpenReplyManager()}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Review AI Replies</span>
                        </button>
                      )}
                    </div>
                  );
                })()}

                {inquiries.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    New contact form and chatbot inquiries will wait in your AI Reply Manager for approval before anything is sent.
                  </p>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {inquiries.slice(0, 5).map((inq) => {
                      const status =
                        inq.replyStatus === 'sent' || inq.replyStatus === 'rejected'
                          ? inq.replyStatus
                          : 'pending_approval';
                      return (
                        <div
                          key={inq.id}
                          className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121317] p-3 text-xs space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#111214] dark:text-zinc-100 truncate">
                              {inq.name} · {inq.scope}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                              {inq.submittedAt}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="font-mono text-xs text-[#2563EB] dark:text-blue-400 truncate">
                              {inq.email}
                            </div>
                            <span
                              className={`text-[11px] font-medium px-1.5 py-0.5 rounded-md border shrink-0 ${
                                status === 'sent'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                                  : status === 'rejected'
                                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200 dark:border-zinc-700'
                                  : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/60'
                              }`}
                            >
                              {status === 'sent'
                                ? 'Sent'
                                : status === 'rejected'
                                ? 'Dismissed'
                                : inq.aiDraftBody
                                ? 'Draft Ready'
                                : 'Needs Approval'}
                            </span>
                          </div>
                          <p className="text-zinc-600 dark:text-zinc-400 line-clamp-2">
                            {inq.message}
                          </p>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {inq.source === 'chatbot' ? 'Chatbot' : 'Contact Form'}
                            </span>
                            {onOpenReplyManager ? (
                              <button
                                type="button"
                                onClick={() => onOpenReplyManager(inq.id)}
                                className="text-xs font-medium text-[#2563EB] dark:text-blue-400 hover:underline transition-colors cursor-pointer shrink-0"
                              >
                                {status === 'pending_approval'
                                  ? 'Review & Approve'
                                  : 'View Details'}
                              </button>
                            ) : (
                              <a
                                href={`mailto:${inq.email}?subject=${encodeURIComponent(
                                  `Re: ${inq.scope} inquiry`
                                )}`}
                                className="text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors shrink-0"
                              >
                                Reply via Email
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right column: Inquiry Form */}
          <div className="lg:col-span-7 bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 lg:p-10">
            {submitted ? (
              <div className="py-8 space-y-5">
                <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  <Check className="w-4 h-4" />
                  <span>Inquiry received</span>
                </div>
                <h3 className="font-display text-2xl font-bold tracking-tight text-[#111214] dark:text-zinc-100">
                  Thank you for reaching out.
                </h3>
                <p className="text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-lg">
                  Your message has been logged for personal review—you will
                  receive a response once approved. You can also send a direct
                  copy to{' '}
                  <a
                    href={`mailto:${email}`}
                    className="text-[#2563EB] dark:text-blue-400 hover:underline"
                  >
                    {email}
                  </a>{' '}
                  if you would like to attach briefs or decks.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-white/90 dark:bg-[#121317]/90 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-[#111214] dark:hover:text-white transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Send Another Note
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      Your Name
                    </span>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Priya Sharma"
                      required
                      className="w-full px-4 py-3 text-sm bg-[#FAFAFA] dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:bg-white dark:focus:bg-[#09090B] focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors"
                    />
                  </label>

                  <label className="block space-y-2">
                    <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                      Email Address
                    </span>
                    <input
                      type="email"
                      value={senderEmail}
                      onChange={(e) => setSenderEmail(e.target.value)}
                      placeholder="priya@company.com"
                      required
                      className="w-full px-4 py-3 text-sm bg-[#FAFAFA] dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:bg-white dark:focus:bg-[#09090B] focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors"
                    />
                  </label>
                </div>

                <div className="space-y-2">
                  <span
                    id="engagement-scope-label"
                    className="text-sm font-medium text-zinc-800 dark:text-zinc-200 block"
                  >
                    Engagement Scope
                  </span>
                  <div
                    role="radiogroup"
                    aria-labelledby="engagement-scope-label"
                    className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-200/65 dark:bg-zinc-900 border border-transparent dark:border-zinc-800 rounded-xl max-w-full"
                  >
                    {scopeOptions.map((option) => {
                      const isSelected = scope === option;
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          onClick={() => setScope(option)}
                          className={`relative px-3.5 py-2 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                            isSelected
                              ? 'text-[#111214] dark:text-zinc-100'
                              : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                          }`}
                        >
                          {isSelected && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-0 rounded-lg bg-white dark:bg-[#1B1D24] shadow-xs"
                            />
                          )}
                          <span className="relative z-10">{option}</span>
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={scope === CUSTOM_SCOPE_OPTION}
                      onClick={() => setScope(CUSTOM_SCOPE_OPTION)}
                      className={`relative inline-flex items-center gap-1 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        scope === CUSTOM_SCOPE_OPTION
                          ? 'text-[#2563EB] dark:text-blue-400'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                      }`}
                    >
                      {scope === CUSTOM_SCOPE_OPTION && (
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 rounded-lg bg-white dark:bg-[#1B1D24] shadow-xs"
                        />
                      )}
                      <Plus className="relative z-10 w-3.5 h-3.5" />
                      <span className="relative z-10">Custom</span>
                    </button>
                  </div>

                  {scope === CUSTOM_SCOPE_OPTION && (
                    <div className="flex items-center gap-2 pt-1">
                      <input
                        type="text"
                        value={customScopeInput}
                        onChange={(e) => setCustomScopeInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomScope();
                          }
                        }}
                        maxLength={80}
                        placeholder="Enter custom scope (e.g. Mobile App, UI Audit, Automation)"
                        aria-label="Custom engagement scope"
                        className="flex-1 px-3.5 py-2.5 text-sm bg-[#FAFAFA] dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:bg-white dark:focus:bg-[#09090B] focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors"
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomScope}
                        disabled={!customScopeInput.trim()}
                        className="inline-flex items-center gap-1 px-3.5 py-2.5 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  )}
                </div>

                <label className="block space-y-2">
                  <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                    Project Overview
                  </span>
                  <textarea
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Tell me about what you are building, key goals, and your target launch window..."
                    required
                    className="w-full px-4 py-3 text-sm bg-[#FAFAFA] dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:bg-white dark:focus:bg-[#09090B] focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors"
                  />
                </label>

                {error && (
                  <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-between gap-4 pt-1">
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">
                    Replies typically within 48 hours
                  </span>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors duration-200 whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    <span>{submitting ? 'Sending...' : 'Send Inquiry'}</span>
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
