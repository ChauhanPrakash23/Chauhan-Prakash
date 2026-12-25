import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Code2, X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { PortfolioProject } from '../types/portfolio';
import { MediaFrame } from './MediaFrame';

interface ProjectLightboxProps {
  project: PortfolioProject | null;
  onClose: () => void;
  onSelectAdjacent: (direction: 'prev' | 'next') => void;
  hasMultiple: boolean;
}

export const ProjectLightbox: React.FC<ProjectLightboxProps> = ({
  project,
  onClose,
  onSelectAdjacent,
  hasMultiple,
}) => {
  const [activeImageIndex, setActiveImageIndex] = useState(0);

  useEffect(() => {
    setActiveImageIndex(0);
  }, [project?.id]);

  useEffect(() => {
    if (!project) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (hasMultiple && event.key === 'ArrowRight') onSelectAdjacent('next');
      if (hasMultiple && event.key === 'ArrowLeft') onSelectAdjacent('prev');
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [project, onClose, onSelectAdjacent, hasMultiple]);

  const prefersReducedMotion = useReducedMotion();

  const allImages = project
    ? [
        ...(project.imageUrl ? [project.imageUrl] : []),
        ...(project.galleryImages ?? []).filter(Boolean),
      ]
    : [];

  const activeImageSrc = allImages[activeImageIndex] ?? project?.imageUrl;

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          key="lightbox-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lightbox-project-title"
          initial={prefersReducedMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReducedMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="fixed inset-0 z-50 bg-[#111214]/82 dark:bg-black/88 backdrop-blur-md flex items-center justify-center p-4 sm:p-6 lg:p-10"
          onClick={onClose}
        >
          <motion.div
            key={project.id}
            initial={
              prefersReducedMotion
                ? false
                : { opacity: 0, scale: 0.97, y: 14 }
            }
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, scale: 0.98, y: 8 }
            }
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-5xl max-h-[92vh] bg-white dark:bg-[#121317] rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-[0_24px_80px_-20px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Modal Header */}
            <div className="flex items-center justify-between gap-4 px-6 sm:px-8 py-4 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121317] shrink-0">
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 min-w-0 truncate">
                <span className="font-medium text-zinc-900 dark:text-zinc-100">
                  {project.category}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{project.year}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{project.client}</span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {hasMultiple && (
                  <>
                    <button
                      type="button"
                      onClick={() => onSelectAdjacent('prev')}
                      aria-label="Previous project"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectAdjacent('next')}
                      aria-label="Next project"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors cursor-pointer"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close case study"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#111214] dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Case Study Content */}
            <div className="overflow-y-auto p-6 sm:p-8 lg:p-10 space-y-10">
              {/* Title, View Project Button & Metadata Row */}
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2.5 min-w-0">
                    <h2
                      id="lightbox-project-title"
                      className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 [text-wrap:balance]"
                    >
                      {project.title}
                    </h2>
                    <p className="text-lg text-zinc-600 dark:text-zinc-400 max-w-3xl leading-relaxed">
                      {project.subtitle}
                    </p>
                  </div>

                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors duration-200 whitespace-nowrap shrink-0 self-start"
                    >
                      <span>View Project</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-6 pt-4 border-t border-zinc-200 dark:border-zinc-800 text-sm">
                  {project.client && (
                    <div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                        Client
                      </div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">
                        {project.client}
                      </div>
                    </div>
                  )}
                  {project.role && (
                    <div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                        Role
                      </div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100">
                        {project.role}
                      </div>
                    </div>
                  )}
                  {project.duration && (
                    <div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                        Duration
                      </div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 font-mono tabular-nums">
                        {project.duration}
                      </div>
                    </div>
                  )}
                  {project.teamSize && (
                    <div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                        Team Size
                      </div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 font-mono tabular-nums">
                        {project.teamSize}
                      </div>
                    </div>
                  )}
                  {project.year && (
                    <div>
                      <div className="text-xs text-zinc-500 dark:text-zinc-400 mb-1">
                        Year
                      </div>
                      <div className="font-medium text-zinc-900 dark:text-zinc-100 font-mono tabular-nums">
                        {project.year}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* High-Resolution Hero Media + Gallery Selector */}
              <div className="space-y-3">
                <div className="aspect-[16/9] w-full rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800">
                  <MediaFrame
                    src={activeImageSrc}
                    alt={`${project.title} showcase`}
                    title={project.title}
                    visualType={project.visualType}
                  />
                </div>

                {allImages.length > 1 && (
                  <div className="flex items-center gap-3 overflow-x-auto pb-1">
                    {allImages.map((imgUrl, idx) => (
                      <button
                        key={`${imgUrl.slice(0, 32)}-${idx}`}
                        type="button"
                        onClick={() => setActiveImageIndex(idx)}
                        className={`relative w-24 h-16 rounded-lg overflow-hidden border shrink-0 transition-all cursor-pointer ${
                          activeImageIndex === idx
                            ? 'border-[#2563EB] dark:border-blue-400 ring-2 ring-[#2563EB]/25'
                            : 'border-zinc-200 dark:border-zinc-800 opacity-70 hover:opacity-100'
                        }`}
                        aria-label={`View image ${idx + 1} of ${project.title}`}
                      >
                        <img
                          src={imgUrl}
                          alt={`${project.title} view ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Measured Outcomes Strip */}
              {project.metrics.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-y border-zinc-200 dark:border-zinc-800">
                  {project.metrics.map((metric) => (
                    <div key={metric.label} className="space-y-1">
                      <div className="font-display text-3xl font-bold tracking-tight text-[#111214] dark:text-zinc-100 font-mono tabular-nums">
                        {metric.value}
                      </div>
                      <div className="text-sm text-zinc-600 dark:text-zinc-400">
                        {metric.label}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Narrative Sections */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="space-y-2">
                  <h3 className="font-display text-lg font-semibold text-[#111214] dark:text-zinc-100">
                    01. The Challenge
                  </h3>
                  <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {project.challenge}
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="font-display text-lg font-semibold text-[#111214] dark:text-zinc-100">
                    02. Design & Engineering
                  </h3>
                  <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {project.approach}
                  </p>
                </div>
                <div className="space-y-2">
                  <h3 className="font-display text-lg font-semibold text-[#111214] dark:text-zinc-100">
                    03. Measured Outcome
                  </h3>
                  <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {project.outcome}
                  </p>
                </div>
              </div>

              {/* Languages, Deliverables & External Links */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-6 border-t border-zinc-200 dark:border-zinc-800">
                <div className="space-y-1.5 text-sm text-zinc-600 dark:text-zinc-400">
                  {project.languages && project.languages.length > 0 && (
                    <div>
                      <span className="font-medium text-zinc-900 dark:text-zinc-100 mr-2">
                        Languages:
                      </span>
                      {project.languages.map((lang, idx) => (
                        <React.Fragment key={`${lang}-${idx}`}>
                          <span className="font-mono text-xs sm:text-sm">{lang}</span>
                          {idx < (project.languages?.length ?? 0) - 1 && (
                            <span
                              className="mx-2 text-zinc-300 dark:text-zinc-700"
                              aria-hidden="true"
                            >
                              ·
                            </span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                  <div>
                    <span className="font-medium text-zinc-900 dark:text-zinc-100 mr-2">
                      Deliverables:
                    </span>
                    {project.deliverables.map((item, idx) => (
                      <React.Fragment key={`${item}-${idx}`}>
                        <span>{item}</span>
                        {idx < project.deliverables.length - 1 && (
                          <span
                            className="mx-2 text-zinc-300 dark:text-zinc-700"
                            aria-hidden="true"
                          >
                            ·
                          </span>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 shrink-0">
                  {project.repoUrl && (
                    <a
                      href={project.repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:text-[#111214] dark:hover:text-white transition-colors whitespace-nowrap"
                    >
                      <Code2 className="w-4 h-4" />
                      <span>Source Code</span>
                    </a>
                  )}
                  {project.liveUrl && (
                    <a
                      href={project.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#2563EB] dark:text-blue-400 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-[#2563EB] dark:hover:border-blue-400 hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition-colors whitespace-nowrap"
                    >
                      <span>View Project</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
