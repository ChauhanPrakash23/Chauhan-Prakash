import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Award,
  Check,
  Download,
  Expand,
  Plus,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type {
  CertificateItem,
  EducationItem,
  PortfolioData,
} from '../types/portfolio';
import { EditorialReveal } from './EditorialReveal';
import { generateResumePdf } from '../utils/resumePdf';

interface CredentialsSectionProps {
  portfolio: PortfolioData;
  education: EducationItem[];
  certificates: CertificateItem[];
  onAddEducation?: () => void;
  onAddCertificate?: () => void;
}

export const CredentialsSection: React.FC<CredentialsSectionProps> = ({
  portfolio,
  education,
  certificates,
  onAddEducation,
  onAddCertificate,
}) => {
  const [activeCertificate, setActiveCertificate] =
    useState<CertificateItem | null>(null);
  const [downloadedPdf, setDownloadedPdf] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const handleDownloadResume = () => {
    generateResumePdf(portfolio);
    setDownloadedPdf(true);
    window.setTimeout(() => setDownloadedPdf(false), 2400);
  };

  useEffect(() => {
    if (!activeCertificate) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveCertificate(null);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeCertificate]);

  return (
    <section
      id="credentials"
      className="py-20 lg:py-28 border-t border-zinc-200 dark:border-zinc-800 bg-white/80 dark:bg-[#121317]/80 backdrop-blur-md scroll-mt-16"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-10 space-y-20">
        {/* Education Subsection (School & College) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
          <div className="lg:col-span-4 space-y-4">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Education <span className="mx-1.5" aria-hidden="true">·</span>{' '}
              <span className="font-mono tabular-nums">
                {education.length}{' '}
                {education.length === 1 ? 'Entry' : 'Entries'}
              </span>
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
              College & school foundations.
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Academic degrees, higher secondary schooling, and honors that
              shaped my craft.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleDownloadResume}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors duration-200 whitespace-nowrap cursor-pointer"
              >
                {downloadedPdf ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                    <span>Resume PDF Downloaded</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>Download Resume PDF</span>
                  </>
                )}
              </button>
              {onAddEducation && (
                <button
                  type="button"
                  onClick={onAddEducation}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-[#FAFAFA] dark:bg-[#0D0E12] border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-[#2563EB] dark:hover:border-blue-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add School or College</span>
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-8">
            {education.length === 0 ? (
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] p-8 text-center space-y-3">
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  No school or college entries added yet.
                </p>
                {onAddEducation && (
                  <button
                    type="button"
                    onClick={onAddEducation}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Education</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-zinc-200 dark:divide-zinc-800 border-y border-zinc-200 dark:border-zinc-800">
                {education.map((edu) => (
                  <EditorialReveal key={edu.id}>
                    <div className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline">
                      <div className="sm:col-span-3 space-y-1">
                        <div className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                          {edu.period}
                        </div>
                        <div className="text-xs text-[#2563EB] dark:text-blue-400 font-medium">
                          {edu.level}
                        </div>
                      </div>

                      <div className="sm:col-span-9 space-y-1.5">
                        <h3 className="font-display text-lg font-semibold text-[#111214] dark:text-zinc-100">
                          {edu.degree}
                        </h3>
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-sm">
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            {edu.institution}
                          </span>
                          {edu.location && (
                            <>
                              <span
                                className="text-zinc-300 dark:text-zinc-700"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                                {edu.location}
                              </span>
                            </>
                          )}
                          {edu.grade && (
                            <>
                              <span
                                className="text-zinc-300 dark:text-zinc-700"
                                aria-hidden="true"
                              >
                                ·
                              </span>
                              <span className="font-mono text-xs font-medium text-zinc-700 dark:text-zinc-300 tabular-nums">
                                {edu.grade}
                              </span>
                            </>
                          )}
                        </div>
                        {edu.highlights && (
                          <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed pt-0.5">
                            {edu.highlights}
                          </p>
                        )}
                      </div>
                    </div>
                  </EditorialReveal>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Certificates Subsection */}
        <div className="pt-16 border-t border-zinc-200 dark:border-zinc-800 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                Certificates & Licenses{' '}
                <span className="mx-1.5" aria-hidden="true">
                  ·
                </span>{' '}
                <span className="font-mono tabular-nums">
                  {certificates.length}{' '}
                  {certificates.length === 1 ? 'Certificate' : 'Certificates'}
                </span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]">
                Verified certifications & specializations.
              </h2>
            </div>

            {onAddCertificate && (
              <button
                type="button"
                onClick={onAddCertificate}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-200 bg-[#FAFAFA] dark:bg-[#0D0E12] border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-[#2563EB] dark:hover:border-blue-400 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Certificate</span>
              </button>
            )}
          </div>

          {certificates.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] p-10 text-center space-y-3">
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {onAddCertificate
                  ? 'Add your course certificates, diplomas, or uploaded certificate images here.'
                  : 'No certificates listed yet.'}
              </p>
              {onAddCertificate && (
                <button
                  type="button"
                  onClick={onAddCertificate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Certificate</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {certificates.map((cert, idx) => (
                <EditorialReveal
                  key={cert.id}
                  delay={Math.min(idx * 0.06, 0.24)}
                  className="flex"
                >
                  <article className="w-full rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-[#FAFAFA] dark:bg-[#0D0E12] overflow-hidden flex flex-col justify-between transition-colors hover:border-zinc-300 dark:hover:border-zinc-700">
                    <div>
                      {cert.imageUrl ? (
                        <button
                          type="button"
                          onClick={() => setActiveCertificate(cert)}
                          className="group relative w-full aspect-[16/10] bg-zinc-100 dark:bg-zinc-900 overflow-hidden block border-b border-zinc-200 dark:border-zinc-800 cursor-pointer"
                          aria-label={`View ${cert.title} certificate image`}
                        >
                          <img
                            src={cert.imageUrl}
                            alt={`${cert.title} certificate`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                          />
                          <span className="absolute right-3 bottom-3 inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#111214]/80 backdrop-blur-sm rounded-md">
                            <Expand className="w-3 h-3" />
                            <span>Inspect</span>
                          </span>
                        </button>
                      ) : (
                        <div className="px-6 pt-6 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
                          <span className="font-mono tabular-nums">
                            {cert.year}
                          </span>
                          <Award
                            className="w-4 h-4 text-zinc-400 dark:text-zinc-500"
                            aria-hidden="true"
                          />
                        </div>
                      )}

                      <div className="p-6 space-y-2">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                          <span>{cert.issuer}</span>
                          {cert.imageUrl && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums shrink-0">
                                {cert.year}
                              </span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-semibold tracking-tight text-[#111214] dark:text-zinc-100 leading-snug">
                          {cert.title}
                        </h3>
                        {cert.credentialId && (
                          <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                            Credential ID: {cert.credentialId}
                          </p>
                        )}
                      </div>
                    </div>

                    {(cert.credentialUrl || cert.imageUrl) && (
                      <div className="px-6 pb-5 pt-3 border-t border-zinc-200/70 dark:border-zinc-800/80 flex items-center justify-between gap-4 text-xs">
                        {cert.imageUrl ? (
                          <button
                            type="button"
                            onClick={() => setActiveCertificate(cert)}
                            className="font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
                          >
                            View Image
                          </button>
                        ) : (
                          <span />
                        )}

                        {cert.credentialUrl && (
                          <a
                            href={cert.credentialUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-[#2563EB] dark:text-blue-400 hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap"
                          >
                            <span>Verify Credential</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    )}
                  </article>
                </EditorialReveal>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Certificate Image Lightbox */}
      <AnimatePresence>
        {activeCertificate && activeCertificate.imageUrl && (
          <motion.div
            key="certificate-lightbox"
            role="dialog"
            aria-modal="true"
            aria-label={activeCertificate.title}
            initial={prefersReducedMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={prefersReducedMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 bg-[#111214]/85 dark:bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
            onClick={() => setActiveCertificate(null)}
          >
            <motion.div
              initial={
                prefersReducedMotion ? false : { opacity: 0, scale: 0.97, y: 10 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={
                prefersReducedMotion ? undefined : { opacity: 0, scale: 0.98 }
              }
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-4xl bg-white dark:bg-[#121317] rounded-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-bold text-[#111214] dark:text-zinc-100 truncate">
                    {activeCertificate.title}
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {activeCertificate.issuer} ·{' '}
                    <span className="font-mono tabular-nums">
                      {activeCertificate.year}
                    </span>
                    {activeCertificate.credentialId && (
                      <>
                        {' '}
                        ·{' '}
                        <span className="font-mono tabular-nums">
                          Credential ID: {activeCertificate.credentialId}
                        </span>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {activeCertificate.credentialUrl && (
                    <a
                      href={activeCertificate.credentialUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#2563EB] dark:text-blue-400 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
                    >
                      <span>Verify</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveCertificate(null)}
                    aria-label="Close certificate preview"
                    className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#111214] dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="p-4 sm:p-6 overflow-auto bg-[#FAFAFA] dark:bg-[#09090B] flex items-center justify-center">
                <img
                  src={activeCertificate.imageUrl}
                  alt={activeCertificate.title}
                  referrerPolicy="no-referrer"
                  className="max-h-[70vh] w-auto object-contain rounded-lg border border-zinc-200 dark:border-zinc-800"
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
