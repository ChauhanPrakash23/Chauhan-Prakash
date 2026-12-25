import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Inbox,
  Loader2,
  Mail,
  MessageSquare,
  RotateCcw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { ContactInquiry, InquiryReplyStatus } from '../types/portfolio';

export type DraftTone = 'warm' | 'concise' | 'formal';

export interface DraftReplyResult {
  subject: string;
  body: string;
  summary?: string;
  draftedAt: string;
}

export interface SendReplyResult {
  sent: boolean;
  sentVia: 'resend' | 'mailto';
  sentAt: string;
  deliveryFailed?: boolean;
  reason?: string;
}

interface AiReplyManagerProps {
  isOpen: boolean;
  onClose: () => void;
  inquiries: ContactInquiry[];
  initialInquiryId?: string | null;
  draftingIds: Set<string>;
  onDraftReply: (
    inquiry: ContactInquiry,
    options: { tone: DraftTone; ownerInstructions?: string }
  ) => Promise<DraftReplyResult>;
  onHumanizeReply: (
    inquiry: ContactInquiry,
    payload: { subject: string; body: string; tone: DraftTone }
  ) => Promise<DraftReplyResult>;
  onSaveDraft: (
    inquiryId: string,
    draft: { subject: string; body: string; ownerNote?: string }
  ) => Promise<void>;
  onApproveAndSend: (
    inquiry: ContactInquiry,
    payload: { subject: string; body: string; ownerApproved: true }
  ) => Promise<SendReplyResult>;
  onMarkSentManually: (
    inquiryId: string,
    payload: { subject: string; body: string; sentVia: 'mailto' | 'manual' }
  ) => Promise<void>;
  onUpdateStatus: (
    inquiryId: string,
    status: 'pending_approval' | 'rejected'
  ) => Promise<void>;
  onDeleteInquiry: (inquiryId: string) => Promise<void>;
}

type StatusFilter = 'pending_approval' | 'sent' | 'rejected' | 'all';

function getEffectiveStatus(inq: ContactInquiry): InquiryReplyStatus {
  if (inq.replyStatus === 'sent' || inq.replyStatus === 'rejected') {
    return inq.replyStatus;
  }
  return 'pending_approval';
}

export const AiReplyManager: React.FC<AiReplyManagerProps> = ({
  isOpen,
  onClose,
  inquiries,
  initialInquiryId,
  draftingIds,
  onDraftReply,
  onHumanizeReply,
  onSaveDraft,
  onApproveAndSend,
  onMarkSentManually,
  onUpdateStatus,
  onDeleteInquiry,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [filter, setFilter] = useState<StatusFilter>('pending_approval');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [subjectDraft, setSubjectDraft] = useState('');
  const [bodyDraft, setBodyDraft] = useState('');
  const [ownerInstructions, setOwnerInstructions] = useState('');
  const [tone, setTone] = useState<DraftTone>('warm');
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [showContext, setShowContext] = useState(false);

  const [permissionChecked, setPermissionChecked] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isHumanizing, setIsHumanizing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedReply, setCopiedReply] = useState(false);

  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'info' | 'error';
    text: string;
    mailtoFallback?: boolean;
  } | null>(null);

  const counts = useMemo(() => {
    let pending = 0;
    let sent = 0;
    let rejected = 0;
    for (const item of inquiries) {
      const s = getEffectiveStatus(item);
      if (s === 'sent') sent += 1;
      else if (s === 'rejected') rejected += 1;
      else pending += 1;
    }
    return { pending, sent, rejected, all: inquiries.length };
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    if (filter === 'all') return inquiries;
    return inquiries.filter((inq) => getEffectiveStatus(inq) === filter);
  }, [inquiries, filter]);

  // Select initial inquiry when opening
  useEffect(() => {
    if (!isOpen) return;
    if (initialInquiryId) {
      const match = inquiries.find((inq) => inq.id === initialInquiryId);
      if (match) {
        const s = getEffectiveStatus(match);
        setFilter(s === 'pending_approval' ? 'pending_approval' : 'all');
        setSelectedId(match.id);
        return;
      }
    }
    if (counts.pending > 0) {
      setFilter('pending_approval');
      const firstPending = inquiries.find(
        (inq) => getEffectiveStatus(inq) === 'pending_approval'
      );
      setSelectedId(firstPending?.id ?? null);
    } else {
      setFilter('all');
      setSelectedId(inquiries[0]?.id ?? null);
    }
  }, [isOpen, initialInquiryId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep selectedId valid when filter or list changes
  useEffect(() => {
    if (!isOpen) return;
    if (selectedId && filteredInquiries.some((i) => i.id === selectedId)) {
      return;
    }
    setSelectedId(filteredInquiries[0]?.id ?? null);
  }, [filteredInquiries, selectedId, isOpen]);

  const selectedInquiry = useMemo(
    () => inquiries.find((i) => i.id === selectedId) ?? null,
    [inquiries, selectedId]
  );

  // Sync editor drafts when selected inquiry changes (or when an auto-draft lands)
  useEffect(() => {
    if (!selectedInquiry) {
      setSubjectDraft('');
      setBodyDraft('');
      setOwnerInstructions('');
      setAiSummary(null);
      setPermissionChecked(false);
      setShowContext(false);
      setFeedbackBanner(null);
      setConfirmDeleteId(null);
      return;
    }
    setSubjectDraft(
      selectedInquiry.aiDraftSubject || `Re: ${selectedInquiry.scope} inquiry`
    );
    setBodyDraft(selectedInquiry.aiDraftBody || '');
    setOwnerInstructions(selectedInquiry.ownerNote || '');
    setPermissionChecked(false);
    setShowContext(false);
    setConfirmDeleteId(null);
    setFeedbackBanner(null);
    setAiSummary(null);
    setCopiedReply(false);
  }, [selectedInquiry?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Update empty draft fields when background auto-draft completes for the active inquiry
  useEffect(() => {
    if (!selectedInquiry) return;
    if (!bodyDraft.trim() && selectedInquiry.aiDraftBody?.trim()) {
      setBodyDraft(selectedInquiry.aiDraftBody);
      if (selectedInquiry.aiDraftSubject?.trim()) {
        setSubjectDraft(selectedInquiry.aiDraftSubject);
      }
    }
  }, [
    selectedInquiry?.aiDraftBody,
    selectedInquiry?.aiDraftSubject,
    selectedInquiry?.id,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const isBusyDrafting =
    isGenerating || (selectedInquiry ? draftingIds.has(selectedInquiry.id) : false);

  const handleGenerateDraft = async () => {
    if (!selectedInquiry || isBusyDrafting || isHumanizing) return;
    setIsGenerating(true);
    setFeedbackBanner(null);
    setPermissionChecked(false);
    try {
      const result = await onDraftReply(selectedInquiry, {
        tone,
        ownerInstructions: ownerInstructions.trim() || undefined,
      });
      setSubjectDraft(result.subject);
      setBodyDraft(result.body);
      setAiSummary(result.summary ?? null);
      setFeedbackBanner({
        type: 'info',
        text: 'New natural draft ready for review. Nothing has been sent yet.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to draft a reply right now. Please try again.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleHumanizeDraft = async () => {
    if (!selectedInquiry || !bodyDraft.trim() || isBusyDrafting || isHumanizing) return;
    setIsHumanizing(true);
    setFeedbackBanner(null);
    setPermissionChecked(false);
    try {
      const result = await onHumanizeReply(selectedInquiry, {
        subject: subjectDraft.trim() || `Re: ${selectedInquiry.scope}`,
        body: bodyDraft.trim(),
        tone,
      });
      setSubjectDraft(result.subject);
      setBodyDraft(result.body);
      setFeedbackBanner({
        type: 'info',
        text: 'Rewritten to sound more natural and personal. Review before sending — nothing has been sent yet.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to humanize the draft right now. Please try again.',
      });
    } finally {
      setIsHumanizing(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!selectedInquiry || isSaving) return;
    setIsSaving(true);
    setFeedbackBanner(null);
    try {
      await onSaveDraft(selectedInquiry.id, {
        subject: subjectDraft.trim() || `Re: ${selectedInquiry.scope} inquiry`,
        body: bodyDraft.trim(),
        ownerNote: ownerInstructions.trim(),
      });
      setFeedbackBanner({
        type: 'success',
        text: 'Draft saved safely. No reply has been sent to the client.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save draft.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleApproveAndSend = async () => {
    if (!selectedInquiry || !permissionChecked || isSending) return;
    const cleanSubject = subjectDraft.trim();
    const cleanBody = bodyDraft.trim();
    if (!cleanSubject || !cleanBody) {
      setFeedbackBanner({
        type: 'error',
        text: 'Please enter both a subject and a reply message before sending.',
      });
      return;
    }

    setIsSending(true);
    setFeedbackBanner(null);
    try {
      const result = await onApproveAndSend(selectedInquiry, {
        subject: cleanSubject,
        body: cleanBody,
        ownerApproved: true,
      });
      if (result.sent) {
        setPermissionChecked(false);
        setFeedbackBanner({
          type: 'success',
          text: `Approved reply sent to ${selectedInquiry.email}.`,
        });
      } else {
        setFeedbackBanner({
          type: result.deliveryFailed ? 'error' : 'info',
          text:
            result.reason ||
            'Automatic email sending is not configured yet. Open Gmail or your email app below to send this approved reply.',
          mailtoFallback: true,
        });
      }
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Unable to send the reply right now.',
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleMarkSent = async (sentVia: 'mailto' | 'manual') => {
    if (!selectedInquiry) return;
    setFeedbackBanner(null);
    try {
      await onMarkSentManually(selectedInquiry.id, {
        subject: subjectDraft.trim() || `Re: ${selectedInquiry.scope} inquiry`,
        body: bodyDraft.trim(),
        sentVia,
      });
      setPermissionChecked(false);
      setFeedbackBanner({
        type: 'success',
        text: 'Marked as sent.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update status.',
      });
    }
  };

  const handleChangeStatus = async (status: 'pending_approval' | 'rejected') => {
    if (!selectedInquiry) return;
    setFeedbackBanner(null);
    try {
      await onUpdateStatus(selectedInquiry.id, status);
      setPermissionChecked(false);
      setFeedbackBanner({
        type: 'info',
        text:
          status === 'rejected'
            ? 'Reply dismissed. No email was sent to this client.'
            : 'Moved back to Needs Approval.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update status.',
      });
    }
  };

  const handleDelete = async (inquiryId: string) => {
    try {
      await onDeleteInquiry(inquiryId);
      setConfirmDeleteId(null);
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to delete inquiry.',
      });
    }
  };

  const effectiveSubject = selectedInquiry
    ? subjectDraft.trim() || `Re: ${selectedInquiry.scope} inquiry`
    : '';
  const effectiveBody = bodyDraft.trim();

  const mailtoHref = selectedInquiry
    ? `mailto:${encodeURIComponent(selectedInquiry.email)}?subject=${encodeURIComponent(
        effectiveSubject
      )}&body=${encodeURIComponent(effectiveBody)}`
    : '#';

  const gmailComposeHref = selectedInquiry
    ? `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
        selectedInquiry.email
      )}&su=${encodeURIComponent(effectiveSubject)}&body=${encodeURIComponent(effectiveBody)}`
    : '#';

  const handleCopyReply = async () => {
    if (!selectedInquiry || (!effectiveSubject && !effectiveBody)) return;
    const textToCopy = `To: ${selectedInquiry.email}\nSubject: ${effectiveSubject}\n\n${effectiveBody}`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedReply(true);
      window.setTimeout(() => setCopiedReply(false), 2000);
    } catch {
      setFeedbackBanner({
        type: 'info',
        text: 'Could not copy automatically. Select the reply text above and copy it manually.',
        mailtoFallback: true,
      });
    }
  };

  const selectedStatus = selectedInquiry
    ? getEffectiveStatus(selectedInquiry)
    : 'pending_approval';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="ai-reply-manager-backdrop"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-sm"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-reply-manager-title"
        >
          <motion.div
            key="ai-reply-manager-panel"
            initial={
              prefersReducedMotion ? false : { opacity: 0, y: 14, scale: 0.985 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion ? undefined : { opacity: 0, y: 10, scale: 0.985 }
            }
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl h-[88vh] max-h-[820px] flex flex-col rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111216] text-[#111214] dark:text-zinc-100 shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-start sm:items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] shrink-0">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
                  <h2
                    id="ai-reply-manager-title"
                    className="font-display text-lg font-bold tracking-tight truncate"
                  >
                    AI Reply Approval Manager
                  </h2>
                  {counts.pending > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 text-xs font-mono font-semibold rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70 tabular-nums">
                      {counts.pending} pending
                    </span>
                  )}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Replies are drafted automatically for inquiries and chatbot messages—never sent without your explicit permission.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close AI Reply Approval Manager"
                className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Filter Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 sm:px-6 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111216] shrink-0">
              <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-transparent dark:border-zinc-800">
                {(
                  [
                    { id: 'pending_approval', label: 'Needs Approval', count: counts.pending },
                    { id: 'sent', label: 'Sent', count: counts.sent },
                    { id: 'rejected', label: 'Dismissed', count: counts.rejected },
                    { id: 'all', label: 'All', count: counts.all },
                  ] as const
                ).map((tab) => {
                  const active = filter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilter(tab.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-[#1B1D24] text-[#111214] dark:text-zinc-100 shadow-xs'
                          : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                      }`}
                    >
                      <span>{tab.label}</span>
                      <span className="font-mono text-[11px] opacity-70 tabular-nums">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5" />
                <span>Manual approval required</span>
              </div>
            </div>

            {/* Body: Split List + Review Panel */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 overflow-hidden">
              {/* Inquiry List */}
              <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-zinc-200 dark:border-zinc-800 overflow-y-auto bg-[#FAFAFA]/60 dark:bg-[#0D0E12]/60 max-h-56 md:max-h-none">
                {filteredInquiries.length === 0 ? (
                  <div className="flex flex-col items-center justify-center text-center p-8 space-y-2 h-full min-h-[160px]">
                    <Inbox className="w-6 h-6 text-zinc-400 dark:text-zinc-500" />
                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      No inquiries here
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {filter === 'pending_approval'
                        ? 'All caught up. New contact form and chatbot inquiries will wait here for your approval.'
                        : 'Try another filter tab to inspect earlier inquiries.'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800/80">
                    {filteredInquiries.map((inq) => {
                      const status = getEffectiveStatus(inq);
                      const isSelected = inq.id === selectedId;
                      const isRowDrafting = draftingIds.has(inq.id);
                      return (
                        <button
                          key={inq.id}
                          type="button"
                          onClick={() => setSelectedId(inq.id)}
                          className={`w-full text-left p-4 space-y-1.5 transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-white dark:bg-[#171920] border-l-2 border-l-[#2563EB] dark:border-l-blue-400'
                              : 'hover:bg-white/70 dark:hover:bg-[#14161D]/70 border-l-2 border-l-transparent'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-sm font-semibold text-[#111214] dark:text-zinc-100 truncate">
                              {inq.name}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">
                              {inq.submittedAt}
                            </span>
                          </div>
                          <div className="text-xs text-[#2563EB] dark:text-blue-400 truncate font-mono">
                            {inq.email}
                          </div>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 line-clamp-2">
                            {inq.message}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 bg-white dark:bg-[#0D0E12]">
                              {inq.source === 'chatbot' ? (
                                <>
                                  <MessageSquare className="w-3 h-3" />
                                  <span>Chatbot</span>
                                </>
                              ) : (
                                <>
                                  <Mail className="w-3 h-3" />
                                  <span>Form</span>
                                </>
                              )}
                            </span>
                            {status === 'pending_approval' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60">
                                {isRowDrafting ? (
                                  <>
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    <span>Drafting...</span>
                                  </>
                                ) : inq.aiDraftBody ? (
                                  <span>Draft Ready</span>
                                ) : (
                                  <span>Needs Draft</span>
                                )}
                              </span>
                            )}
                            {status === 'sent' && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60">
                                <Check className="w-3 h-3" />
                                <span>Sent</span>
                              </span>
                            )}
                            {status === 'rejected' && (
                              <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                                Dismissed
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Detail & Approval Editor */}
              <div className="md:col-span-8 overflow-y-auto p-5 sm:p-6 space-y-5">
                {!selectedInquiry ? (
                  <div className="flex flex-col items-center justify-center h-full text-center space-y-2 py-12">
                    <Sparkles className="w-7 h-7 text-zinc-300 dark:text-zinc-600" />
                    <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                      Select an inquiry to review its AI-drafted reply
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm">
                      You can edit any draft, regenerate with custom instructions, or dismiss it. Nothing is sent until you check permission and click Approve & Send.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Permission / Status Banner */}
                    {selectedStatus === 'pending_approval' ? (
                      <div className="flex items-start gap-2.5 p-3.5 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs">
                        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <div className="font-semibold">
                            Waiting for your permission — nothing has been sent to this client yet.
                          </div>
                          <div className="opacity-85">
                            Review or edit the draft below. Sending only happens when you confirm permission and click Approve & Send Reply.
                          </div>
                        </div>
                      </div>
                    ) : selectedStatus === 'sent' ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 text-xs">
                        <div className="flex items-center gap-2 font-medium">
                          <Check className="w-4 h-4 shrink-0" />
                          <span>
                            Reply approved and marked sent
                            {selectedInquiry.sentVia === 'resend'
                              ? ' via Resend email'
                              : selectedInquiry.sentVia === 'mailto'
                              ? ' via your email app'
                              : ''}
                            {selectedInquiry.sentAt ? ` · ${selectedInquiry.sentAt}` : ''}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleChangeStatus('pending_approval')}
                          className="text-xs font-medium underline hover:opacity-80 cursor-pointer"
                        >
                          Draft Follow-Up
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 text-xs">
                        <span>This inquiry reply was dismissed. No email was sent.</span>
                        <button
                          type="button"
                          onClick={() => handleChangeStatus('pending_approval')}
                          className="inline-flex items-center gap-1 font-medium text-[#2563EB] dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restore to Pending</span>
                        </button>
                      </div>
                    )}

                    {/* Client Details & Original Inquiry */}
                    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-base font-bold text-[#111214] dark:text-zinc-100">
                              {selectedInquiry.name}
                            </h3>
                            <span className="px-2 py-0.5 text-[11px] font-medium rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#14161D] text-zinc-700 dark:text-zinc-300">
                              {selectedInquiry.scope}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                            <span className="font-mono text-[#2563EB] dark:text-blue-400">
                              {selectedInquiry.email}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {selectedInquiry.source === 'chatbot'
                                ? 'Via Portfolio AI Chatbot'
                                : 'Via Contact Form'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {selectedInquiry.submittedAt}
                            </span>
                          </div>
                        </div>

                        {confirmDeleteId === selectedInquiry.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(selectedInquiry.id)}
                              className="px-2.5 py-1 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 cursor-pointer"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedInquiry.id)}
                            aria-label="Delete inquiry"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg text-zinc-500 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>

                      <div className="text-sm text-zinc-800 dark:text-zinc-200 whitespace-pre-line leading-relaxed pt-1 border-t border-zinc-200/70 dark:border-zinc-800/70">
                        {selectedInquiry.message}
                      </div>

                      {selectedInquiry.chatContext && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => setShowContext((prev) => !prev)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-[#2563EB] dark:hover:text-blue-400 cursor-pointer"
                          >
                            {showContext ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {showContext
                                ? 'Hide Chatbot Context'
                                : 'View Prior Chatbot Context'}
                            </span>
                          </button>
                          {showContext && (
                            <div className="mt-2 p-3 rounded-lg bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-400 whitespace-pre-line max-h-40 overflow-y-auto">
                              {selectedInquiry.chatContext}
                            </div>
                          )}
                        </div>
                      )}

                      {aiSummary && (
                        <div className="text-xs text-zinc-600 dark:text-zinc-300 bg-white dark:bg-[#121317] border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-2">
                          <span className="font-semibold text-[#111214] dark:text-zinc-100">
                            Quick summary:{' '}
                          </span>
                          {aiSummary}
                        </div>
                      )}
                    </div>

                    {/* AI Draft Generator Controls */}
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 uppercase tracking-wider">
                          Draft Reply
                        </label>
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={handleHumanizeDraft}
                            disabled={isHumanizing || isBusyDrafting || !bodyDraft.trim()}
                            title="Rewrite this draft so it sounds natural and personally typed"
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#14161D] text-zinc-700 dark:text-zinc-200 hover:border-[#2563EB] dark:hover:border-blue-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                          >
                            {isHumanizing ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                <span>Humanizing...</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Humanize</span>
                              </>
                            )}
                          </button>
                          {selectedInquiry.draftedAt && (
                            <span className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 tabular-nums">
                              Last drafted {selectedInquiry.draftedAt}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        <div className="sm:col-span-4 inline-flex items-center gap-1 p-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800">
                          {(['warm', 'concise', 'formal'] as const).map((option) => (
                            <button
                              key={option}
                              type="button"
                              onClick={() => setTone(option)}
                              className={`flex-1 py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                                tone === option
                                  ? 'bg-white dark:bg-[#1B1D24] text-[#111214] dark:text-zinc-100 shadow-xs'
                                  : 'text-zinc-600 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                              }`}
                            >
                              {option}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={ownerInstructions}
                          onChange={(e) => setOwnerInstructions(e.target.value)}
                          placeholder="Optional note for AI (e.g. offer a 20-min call this week)"
                          className="sm:col-span-5 px-3 py-2 text-xs bg-[#FAFAFA] dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                        />
                        <button
                          type="button"
                          onClick={handleGenerateDraft}
                          disabled={isBusyDrafting}
                          className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                        >
                          {isBusyDrafting ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Drafting...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>
                                {bodyDraft.trim() ? 'Regenerate Draft' : 'Draft with AI'}
                              </span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Subject & Body Fields */}
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          Email Subject
                        </span>
                        <input
                          type="text"
                          value={subjectDraft}
                          onChange={(e) => {
                            setSubjectDraft(e.target.value);
                            setPermissionChecked(false);
                          }}
                          placeholder={`Re: ${selectedInquiry.scope} inquiry`}
                          className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                        />
                      </label>

                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                          Reply Message (editable before approving)
                        </span>
                        <textarea
                          rows={7}
                          value={bodyDraft}
                          onChange={(e) => {
                            setBodyDraft(e.target.value);
                            setPermissionChecked(false);
                          }}
                          placeholder="Click 'Draft with AI' to generate a tailored reply for your review, or write your response manually..."
                          className="w-full px-3.5 py-3 text-sm leading-relaxed bg-white dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400"
                        />
                      </label>
                    </div>

                    {/* Feedback / Delivery Notice */}
                    {feedbackBanner && (
                      <div
                        role={feedbackBanner.type === 'error' ? 'alert' : 'status'}
                        className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                          feedbackBanner.type === 'error'
                            ? 'border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                            : feedbackBanner.type === 'success'
                            ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                            : 'border-blue-200 dark:border-blue-900/60 bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-200'
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          {feedbackBanner.type === 'error' ? (
                            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          ) : feedbackBanner.type === 'success' ? (
                            <Check className="w-4 h-4 shrink-0 mt-0.5" />
                          ) : (
                            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                          )}
                          <span>{feedbackBanner.text}</span>
                        </div>
                        {feedbackBanner.mailtoFallback && (
                          <div className="flex flex-wrap items-center gap-2 pl-6 pt-1">
                            <a
                              href={gmailComposeHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Open in Gmail</span>
                            </a>
                            <a
                              href={mailtoHref}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#111214] dark:bg-zinc-100 text-white dark:text-zinc-950 hover:opacity-90 transition-opacity"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open in Email App</span>
                            </a>
                            <button
                              type="button"
                              onClick={handleCopyReply}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-[#121317] text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                            >
                              {copiedReply ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span>Copy Reply</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkSent('mailto')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#121317] text-emerald-800 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Mark as Sent</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Explicit Permission Gate & Action Buttons */}
                    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] p-4 space-y-3.5">
                      <label className="flex items-start gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={permissionChecked}
                          onChange={(e) => setPermissionChecked(e.target.checked)}
                          className="mt-0.5 w-4 h-4 rounded border-zinc-300 dark:border-zinc-700 accent-[#2563EB] cursor-pointer"
                        />
                        <span>
                          I have reviewed this message and give explicit permission to send it to{' '}
                          <span className="font-mono font-semibold text-[#111214] dark:text-zinc-100">
                            {selectedInquiry.email}
                          </span>
                          .
                        </span>
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleSaveDraft}
                            disabled={isSaving || !bodyDraft.trim()}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#121317] text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-500 transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {isSaving ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Save className="w-3.5 h-3.5" />
                            )}
                            <span>Save Draft</span>
                          </button>

                          <a
                            href={gmailComposeHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#121317] text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-500 transition-colors"
                          >
                            <Mail className="w-3.5 h-3.5" />
                            <span>Gmail</span>
                          </a>

                          <a
                            href={mailtoHref}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#121317] text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-500 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Email App</span>
                          </a>

                          {selectedStatus !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => handleChangeStatus('rejected')}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                            >
                              <span>Dismiss</span>
                            </button>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={handleApproveAndSend}
                          disabled={
                            !permissionChecked ||
                            !subjectDraft.trim() ||
                            !bodyDraft.trim() ||
                            isSending
                          }
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                        >
                          {isSending ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Sending...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-3.5 h-3.5" />
                              <span>Approve & Send Reply</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
