import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Loader2,
  Mail,
  MessageSquare,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ContactInquiry, PortfolioData } from '../types/portfolio';

interface PortfolioChatbotProps {
  portfolio: PortfolioData;
  onSubmitInquiry: (
    inquiry: Omit<ContactInquiry, 'id' | 'submittedAt'> & {
      source?: 'chatbot' | 'contact-form';
      chatContext?: string;
    }
  ) => Promise<void> | void;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onThinkingChange?: (thinking: boolean) => void;
  hideTrigger?: boolean;
  partnerName?: string;
  partnerRole?: string;
  partnerImage?: string;
  partnerGreeting?: string;
  accentColor?: string;
  accentSoft?: string;
  accentDeep?: string;
}

interface ExtractedContact {
  readyToSubmit: boolean;
  name: string;
  email: string;
  scope: string;
  message: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  suggestedPrompts?: string[];
  showContactCard?: boolean;
  prefillContact?: Partial<ExtractedContact>;
  submittedReceipt?: {
    name: string;
    email: string;
    scope: string;
    message: string;
  };
  isError?: boolean;
}

const SCOPE_OPTIONS = [
  'Full-Stack Web App',
  'Frontend Architecture',
  'Backend & APIs',
  'Technical Advisory',
];
const CUSTOM_SCOPE_OPTION = '__custom__';

function createWelcomeMessage(
  portfolio: PortfolioData,
  partnerName?: string,
  partnerGreeting?: string
): ChatMessage {
  const firstName = portfolio.name.trim().split(/\s+/)[0] || portfolio.name;
  const text = partnerName
    ? `I'm ${partnerName}, ${firstName}'s partner AI. ${
        partnerGreeting ||
        `Ask me anything about ${firstName}'s projects, skills, or availability—or send an inquiry directly.`
      }`
    : `Hello! I'm ${firstName}'s portfolio assistant. Ask me anything about ${firstName}'s projects, experience, skills, or availability—or tell me about your project and I'll send your inquiry right over.`;

  return {
    id: 'welcome',
    role: 'model',
    text,
    suggestedPrompts: [
      `What has ${firstName} built recently?`,
      'Are you available for a project?',
      'Send a contact inquiry',
    ],
  };
}

function buildPortfolioPayload(portfolio: PortfolioData) {
  return {
    name: portfolio.name,
    role: portfolio.role,
    location: portfolio.location,
    availability: portfolio.availability,
    headline: portfolio.headline,
    lead: portfolio.lead,
    email: portfolio.email,
    phone: portfolio.phone,
    aboutHeading: portfolio.aboutHeading,
    aboutParagraphs: portfolio.aboutParagraphs,
    capabilities: portfolio.capabilities,
    principles: portfolio.principles,
    metrics: portfolio.metrics.map(({ value, label, context }) => ({
      value,
      label,
      context,
    })),
    projects: portfolio.projects.map(
      ({
        title,
        subtitle,
        category,
        year,
        client,
        role,
        duration,
        teamSize,
        summary,
        challenge,
        approach,
        outcome,
        deliverables,
        languages,
        metrics,
        liveUrl,
        repoUrl,
      }) => ({
        title,
        subtitle,
        category,
        year,
        client,
        role,
        duration,
        teamSize,
        summary,
        challenge,
        approach,
        outcome,
        deliverables,
        languages,
        metrics,
        liveUrl,
        repoUrl,
      })
    ),
    education: portfolio.education.map(
      ({ level, institution, degree, period, location, grade, highlights }) => ({
        level,
        institution,
        degree,
        period,
        location,
        grade,
        highlights,
      })
    ),
    certificates: portfolio.certificates.map(
      ({ title, issuer, year, credentialId, credentialUrl }) => ({
        title,
        issuer,
        year,
        credentialId,
        credentialUrl,
      })
    ),
    experience: portfolio.experience.map(
      ({ period, role, company, location, impact }) => ({
        period,
        role,
        company,
        location,
        impact,
      })
    ),
    testimonial: portfolio.testimonial,
    socials: portfolio.socials,
    customLinks: portfolio.customLinks.map(({ label, url }) => ({
      label,
      url,
    })),
  };
}

export const PortfolioChatbot: React.FC<PortfolioChatbotProps> = ({
  portfolio,
  onSubmitInquiry,
  isOpen,
  onOpenChange,
  onThinkingChange,
  hideTrigger = false,
  partnerName,
  partnerRole,
  partnerImage,
  partnerGreeting,
  accentColor = '#2563EB',
  accentSoft = '#93C5FD',
  accentDeep = '#1D4ED8',
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(portfolio, partnerName, partnerGreeting),
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [createWelcomeMessage(portfolio, partnerName, partnerGreeting)];
      }
      return prev;
    });
  }, [portfolio, partnerName, partnerGreeting]);

  useEffect(() => {
    onThinkingChange?.(isLoading);
  }, [isLoading, onThinkingChange]);

  // Inline quick-contact composer state
  const [contactFormOpen, setContactFormOpen] = useState(false);
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactScope, setContactScope] = useState(SCOPE_OPTIONS[0]);
  const [contactCustomScope, setContactCustomScope] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSubmitting, setContactSubmitting] = useState(false);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const wasOpenRef = useRef(isOpen);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading, contactFormOpen]);

  // Clear previous conversation cleanly whenever the chat is closed
  useEffect(() => {
    if (wasOpenRef.current && !isOpen) {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      setIsLoading(false);
      setInputValue('');
      setContactFormOpen(false);
      setContactError(null);
      setMessages([createWelcomeMessage(portfolio, partnerName, partnerGreeting)]);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, portfolio, partnerName, partnerGreeting]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 140);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [isOpen, onOpenChange]);

  const buildRecentChatContext = (history: ChatMessage[]): string | undefined => {
    const turns = history
      .filter((m) => m.id !== 'welcome' && !m.isError)
      .slice(-4)
      .map((m) => `${m.role === 'user' ? 'Client' : 'Assistant'}: ${m.text.trim()}`);
    if (turns.length === 0) return undefined;
    return turns.join('\n').slice(0, 1400);
  };

  const dispatchInquiry = async (
    payload: {
      name: string;
      email: string;
      scope: string;
      message: string;
    },
    historySnapshot?: ChatMessage[]
  ) => {
    const cleanedScope = payload.scope.trim().slice(0, 80);
    const normalizedScope = cleanedScope || SCOPE_OPTIONS[0];
    const chatContext = buildRecentChatContext(historySnapshot ?? messages);

    await onSubmitInquiry({
      name: payload.name,
      email: payload.email,
      scope: normalizedScope,
      message: payload.message,
      source: 'chatbot',
      chatContext,
    });
  };

  const openInlineContact = (prefill?: Partial<ExtractedContact>) => {
    if (prefill?.name) setContactName(prefill.name);
    if (prefill?.email) setContactEmail(prefill.email);
    if (prefill?.scope?.trim()) {
      const incoming = prefill.scope.trim().slice(0, 80);
      if (SCOPE_OPTIONS.includes(incoming)) {
        setContactScope(incoming);
        setContactCustomScope('');
      } else {
        setContactScope(CUSTOM_SCOPE_OPTION);
        setContactCustomScope(incoming);
      }
    }
    if (prefill?.message) setContactMessage(prefill.message);
    setContactError(null);
    setContactFormOpen(true);
  };

  const handleSendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? inputValue).trim();
    if (!text || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInputValue('');
    setIsLoading(true);

    try {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .map((m) => ({ role: m.role, text: m.text }));

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          messages: apiMessages,
          portfolioContext: buildPortfolioPayload(portfolio),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || 'Could not reach the portfolio AI assistant right now.'
        );
      }

      if (controller.signal.aborted) return;

      const extracted = data.extractedContact as ExtractedContact | undefined;
      let submittedReceipt: ChatMessage['submittedReceipt'] | undefined;

      if (
        extracted?.readyToSubmit &&
        extracted.name?.trim() &&
        extracted.email?.trim() &&
        extracted.message?.trim()
      ) {
        const cleanPayload = {
          name: extracted.name.trim(),
          email: extracted.email.trim(),
          scope: SCOPE_OPTIONS.includes(extracted.scope)
            ? extracted.scope
            : SCOPE_OPTIONS[0],
          message: extracted.message.trim(),
        };
        await dispatchInquiry(cleanPayload, nextHistory);
        submittedReceipt = cleanPayload;
        setContactFormOpen(false);
      }

      if (controller.signal.aborted) return;

      const assistantMsg: ChatMessage = {
        id: `model-${Date.now()}`,
        role: 'model',
        text:
          typeof data.reply === 'string' && data.reply.trim()
            ? data.reply.trim()
            : 'I can help answer questions about this portfolio or send your message.',
        suggestedPrompts: Array.isArray(data.suggestedPrompts)
          ? data.suggestedPrompts.slice(0, 3)
          : [],
        showContactCard: Boolean(data.contactIntent && !submittedReceipt),
        prefillContact: extracted,
        submittedReceipt,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        return;
      }
      const errorText =
        err instanceof Error
          ? err.message
          : 'Unable to get a response right now. Please try again.';
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: errorText,
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInlineContactSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setContactError(null);

    if (!contactName.trim() || !contactEmail.trim() || !contactMessage.trim()) {
      setContactError('Please fill in your name, email, and message.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      setContactError('Please enter a valid email address.');
      return;
    }

    const resolvedScope =
      contactScope === CUSTOM_SCOPE_OPTION
        ? contactCustomScope.trim().slice(0, 80)
        : contactScope;
    if (!resolvedScope) {
      setContactError('Please enter a custom engagement scope.');
      return;
    }

    setContactSubmitting(true);
    const payload = {
      name: contactName.trim(),
      email: contactEmail.trim(),
      scope: resolvedScope,
      message: contactMessage.trim(),
    };

    await dispatchInquiry(payload, messages);
    setContactSubmitting(false);
    setContactFormOpen(false);
    setContactName('');
    setContactEmail('');
    setContactCustomScope('');
    setContactMessage('');

    setMessages((prev) => [
      ...prev,
      {
        id: `receipt-${Date.now()}`,
        role: 'model',
        text: `Thanks ${payload.name}! Your inquiry for ${payload.scope} has been logged for ${portfolio.name}'s review. You will receive a personal reply once approved.`,
        submittedReceipt: payload,
      },
    ]);
  };

  const handleResetChat = () => {
    setMessages([createWelcomeMessage(portfolio, partnerName, partnerGreeting)]);
    setContactFormOpen(false);
    setContactError(null);
  };

  const firstName = portfolio.name.trim().split(/\s+/)[0] || portfolio.name;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col items-end">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            key="portfolio-ai-panel"
            aria-label={`${portfolio.name} AI Assistant`}
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, y: 16, scale: 0.97 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, y: 12, scale: 0.97 }
            }
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`${
              hideTrigger ? 'mb-0' : 'mb-3'
            } w-[380px] sm:w-[410px] max-w-[calc(100vw-2rem)] h-[560px] max-h-[calc(100vh-7rem)] bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-[0_24px_64px_-18px_rgba(17,18,20,0.28)] dark:shadow-[0_28px_72px_-16px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden`}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {partnerImage && (
                  <div
                    className="w-10 h-10 rounded-xl p-[2px] shrink-0 shadow-sm"
                    style={{
                      background: `linear-gradient(135deg, ${accentSoft}, ${accentColor}, ${accentDeep})`,
                    }}
                  >
                    <img
                      src={partnerImage}
                      alt={partnerName || 'Partner AI Avatar'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full rounded-[10px] object-cover object-top"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="font-display text-sm font-bold tracking-tight text-[#111214] dark:text-zinc-100 truncate">
                    {partnerName
                      ? `${partnerName} · ${firstName}'s AI`
                      : `${firstName}'s Portfolio AI`}
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {partnerRole || 'Ask about projects, skills, or send an inquiry'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openInlineContact()}
                  title="Send direct inquiry"
                  aria-label="Send direct inquiry"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetChat}
                  title="Reset conversation"
                  aria-label="Reset conversation"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label="Close assistant"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Message Thread */}
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${
                      isUser ? 'items-end' : 'items-start'
                    } space-y-2`}
                  >
                    <div
                      className={`max-w-[88%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-line ${
                        isUser
                          ? 'bg-[#111214] dark:bg-zinc-100 text-white dark:text-zinc-950'
                          : msg.isError
                          ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60'
                          : 'bg-[#F4F5F7] dark:bg-[#191B22] text-[#111214] dark:text-zinc-100 border border-zinc-200/70 dark:border-zinc-800'
                      }`}
                    >
                      {msg.text}
                    </div>

                    {/* Submitted Inquiry Receipt */}
                    {msg.submittedReceipt && (
                      <div className="w-full max-w-[92%] rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-2 text-xs">
                        <div className="flex items-center gap-1.5 font-medium text-emerald-800 dark:text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          <span>Contact inquiry sent to {portfolio.name}</span>
                        </div>
                        <div className="text-zinc-600 dark:text-zinc-300 space-y-0.5">
                          <div>
                            {msg.submittedReceipt.name} · {msg.submittedReceipt.email}
                          </div>
                          <div>Scope: {msg.submittedReceipt.scope}</div>
                        </div>
                        <a
                          href={`mailto:${encodeURIComponent(
                            portfolio.email
                          )}?subject=${encodeURIComponent(
                            `${msg.submittedReceipt.scope} inquiry from ${msg.submittedReceipt.name}`
                          )}&body=${encodeURIComponent(
                            `Name: ${msg.submittedReceipt.name}\nEmail: ${msg.submittedReceipt.email}\nScope: ${msg.submittedReceipt.scope}\n\n${msg.submittedReceipt.message}`
                          )}`}
                          className="inline-flex items-center gap-1 font-medium text-[#2563EB] dark:text-blue-400 hover:underline pt-0.5"
                        >
                          <span>Also open in your email app</span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}

                    {/* Action Button when AI detects Contact Intent */}
                    {msg.showContactCard && !contactFormOpen && (
                      <button
                        type="button"
                        onClick={() => openInlineContact(msg.prefillContact)}
                        className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        <span>Open Quick Contact Form</span>
                      </button>
                    )}

                    {/* Suggested Follow-Up Prompts */}
                    {!isUser &&
                      msg.suggestedPrompts &&
                      msg.suggestedPrompts.length > 0 &&
                      msg.id === messages[messages.length - 1]?.id &&
                      !isLoading && (
                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {msg.suggestedPrompts.map((prompt) => (
                            <button
                              key={prompt}
                              type="button"
                              onClick={() => {
                                if (prompt.toLowerCase().includes('send a contact')) {
                                  openInlineContact();
                                } else {
                                  handleSendMessage(prompt);
                                }
                              }}
                              className="px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-white dark:bg-[#0D0E12] border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-[#2563EB] dark:hover:border-blue-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer text-left"
                            >
                              {prompt}
                            </button>
                          ))}
                        </div>
                      )}
                  </div>
                );
              })}

              {/* Inline Quick Contact Form */}
              {contactFormOpen && (
                <form
                  onSubmit={handleInlineContactSubmit}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] p-4 space-y-3"
                  noValidate
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-semibold text-[#111214] dark:text-zinc-100">
                      Send Message to {portfolio.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setContactFormOpen(false)}
                      aria-label="Close contact form"
                      className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    <input
                      type="text"
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                    />
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="Your email address"
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                    />
                    <select
                      value={contactScope}
                      onChange={(e) => setContactScope(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                    >
                      {SCOPE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                      <option value={CUSTOM_SCOPE_OPTION}>+ Custom Scope...</option>
                    </select>
                    {contactScope === CUSTOM_SCOPE_OPTION && (
                      <input
                        type="text"
                        value={contactCustomScope}
                        onChange={(e) => setContactCustomScope(e.target.value)}
                        maxLength={80}
                        placeholder="Enter custom scope (e.g. Mobile App)"
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                      />
                    )}
                    <textarea
                      rows={3}
                      value={contactMessage}
                      onChange={(e) => setContactMessage(e.target.value)}
                      placeholder="Brief project goals and timeline..."
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                    />
                  </div>

                  {contactError && (
                    <p className="text-xs text-red-600 dark:text-red-400" role="alert">
                      {contactError}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setContactFormOpen(false)}
                      className="px-3 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={contactSubmitting}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <span>{contactSubmitting ? 'Sending...' : 'Send Inquiry'}</span>
                      <Send className="w-3 h-3" />
                    </button>
                  </div>
                </form>
              )}

              {isLoading && (
                <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 px-1">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2563EB] dark:text-blue-400" />
                  <span>
                    {partnerName
                      ? `${partnerName.split(' ')[0]} is thinking...`
                      : 'Thinking...'}
                  </span>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="p-3.5 border-t border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                placeholder={`Ask about ${firstName} or send a note...`}
                disabled={isLoading}
                className="flex-1 px-3.5 py-2.5 text-sm bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors"
              />
              <button
                type="submit"
                disabled={isLoading || !inputValue.trim()}
                aria-label="Send message"
                className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#111214] dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Fallback Floating Trigger Button when the floating Companion AI Bot is turned off */}
      {!hideTrigger && (
        <button
          type="button"
          onClick={() => onOpenChange(!isOpen)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Close Portfolio AI chat' : 'Open Portfolio AI chat'}
          className="inline-flex items-center gap-2.5 px-4 h-12 rounded-xl bg-[#111214] dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white shadow-[0_12px_32px_-8px_rgba(17,18,20,0.38)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.75)] border border-white/10 dark:border-black/10 text-sm font-medium transition-colors duration-200 whitespace-nowrap cursor-pointer"
        >
          {isOpen ? (
            <>
              <X className="w-4 h-4" />
              <span>Close Chat</span>
            </>
          ) : partnerImage ? (
            <>
              <img
                src={partnerImage}
                alt={partnerName || 'Partner AI'}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover object-top ring-1 ring-white/25 dark:ring-black/20"
              />
              <span>
                {partnerName
                  ? `Ask ${partnerName.split(' ')[0]}`
                  : 'Ask Portfolio AI'}
              </span>
            </>
          ) : (
            <>
              <MessageSquare className="w-4 h-4" />
              <span>Ask Portfolio AI</span>
            </>
          )}
        </button>
      )}
    </div>
  );
};
