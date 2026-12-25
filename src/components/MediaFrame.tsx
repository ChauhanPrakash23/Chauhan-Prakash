import React, { useState } from 'react';
import { Layers } from 'lucide-react';

interface MediaFrameProps {
  src?: string;
  alt: string;
  title: string;
  visualType?: 'photo' | 'specimen';
  className?: string;
  imgClassName?: string;
}

export const MediaFrame: React.FC<MediaFrameProps> = ({
  src,
  alt,
  title,
  visualType = 'photo',
  className = '',
  imgClassName = '',
}) => {
  const [hasError, setHasError] = useState(false);

  if (visualType === 'specimen') {
    return (
      <div
        className={`relative w-full h-full bg-[#F4F5F7] dark:bg-[#16181D] text-[#111214] dark:text-zinc-100 overflow-hidden select-none flex flex-col justify-between p-6 ${className}`}
        aria-label={alt}
      >
        <div
          className="absolute inset-0 opacity-[0.45] dark:opacity-[0.14]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #94A3B8 1px, transparent 1px), linear-gradient(to bottom, #94A3B8 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
        <div className="relative z-10 flex items-center justify-between text-xs font-mono text-zinc-500 dark:text-zinc-400">
          <span>Aa · Scale 1.25</span>
          <span className="tabular-nums">58 Primitives</span>
        </div>

        <div className="relative z-10 my-auto py-4 space-y-4">
          <div className="grid grid-cols-4 gap-2.5">
            <div className="h-12 rounded-lg bg-[#111214] dark:bg-zinc-950 dark:border dark:border-zinc-800 flex items-end p-2">
              <span className="text-[10px] font-mono text-zinc-300">#111214</span>
            </div>
            <div className="h-12 rounded-lg bg-[#2563EB] flex items-end p-2">
              <span className="text-[10px] font-mono text-white">#2563EB</span>
            </div>
            <div className="h-12 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-end p-2">
              <span className="text-[10px] font-mono text-zinc-600 dark:text-zinc-200">#FFFFFF</span>
            </div>
            <div className="h-12 rounded-lg bg-[#E5E7EB] dark:bg-zinc-700 flex items-end p-2">
              <span className="text-[10px] font-mono text-zinc-700 dark:text-zinc-200">#E5E7EB</span>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0D0E12] border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display font-semibold text-base tracking-tight text-zinc-900 dark:text-zinc-100">
                Typography & Spacing
              </span>
              <span className="font-mono text-[11px] text-[#2563EB] dark:text-blue-400 tabular-nums">
                4px / 8px / 16px
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 pt-1">
              <div className="h-7 rounded-md bg-[#111214] dark:bg-zinc-100 flex items-center justify-center text-[11px] font-medium text-white dark:text-zinc-950">
                Primary
              </div>
              <div className="h-7 rounded-md bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center text-[11px] font-medium text-zinc-800 dark:text-zinc-200">
                Secondary
              </div>
              <div className="h-7 rounded-md border border-[#2563EB] dark:border-blue-400 flex items-center justify-center text-[11px] font-medium text-[#2563EB] dark:text-blue-400">
                Focus Ring
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[11px] font-mono text-zinc-500 dark:text-zinc-400 border-t border-zinc-200/80 dark:border-zinc-800 pt-3">
          <span>Tokens · WCAG AA</span>
          <span className="tabular-nums">92% Adoption</span>
        </div>
      </div>
    );
  }

  if (!src || hasError) {
    return (
      <div
        className={`w-full h-full bg-gradient-to-br from-zinc-100 via-zinc-50 to-slate-200 dark:from-zinc-900 dark:via-zinc-900 dark:to-zinc-800 flex flex-col items-center justify-center p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Layers className="w-6 h-6 text-zinc-400 dark:text-zinc-500 mb-3" strokeWidth={1.5} />
        <span className="font-display font-semibold text-base text-zinc-700 dark:text-zinc-200 tracking-tight">
          {title}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-zinc-100 dark:bg-zinc-900 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover ${imgClassName}`}
      />
    </div>
  );
};
