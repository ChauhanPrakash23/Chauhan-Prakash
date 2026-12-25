import React, { useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import type { AnimatedThemeId } from '../types/portfolio';
import {
  ANIMATED_THEMES,
  ANIME_THEME_LIST,
} from '../data/animatedThemes';
import type { ThemeMode } from './CustomizeDrawer';

interface ThemeQuickSwitcherProps {
  theme: ThemeMode;
  onThemeChange: (next: ThemeMode) => void;
  animatedTheme: AnimatedThemeId;
  onAnimatedThemeChange: (next: AnimatedThemeId) => void;
  motionEnabled: boolean;
  onMotionEnabledChange: (next: boolean) => void;
  compact?: boolean;
}

export const ThemeQuickSwitcher: React.FC<ThemeQuickSwitcherProps> = ({
  theme,
  onThemeChange,
  animatedTheme,
  onAnimatedThemeChange,
  motionEnabled,
  onMotionEnabledChange,
  compact = false,
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const activePreset = ANIMATED_THEMES[animatedTheme];

  const renderPresetList = (presets: typeof ANIME_THEME_LIST) => (
    <div className="grid grid-cols-1 gap-1.5">
      {presets.map((preset) => {
        const isActive = preset.id === animatedTheme;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => {
              onAnimatedThemeChange(preset.id);
              setOpen(false);
            }}
            className={`w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl border text-left transition-colors cursor-pointer ${
              isActive
                ? 'border-zinc-900 dark:border-zinc-200 bg-zinc-50 dark:bg-zinc-900/90'
                : 'border-transparent hover:bg-zinc-50 dark:hover:bg-zinc-900/50'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {preset.characterImage ? (
                <img
                  src={preset.characterImage}
                  alt={preset.characterAlt || preset.label}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-cover object-top shrink-0 ring-1 ring-black/15 dark:ring-white/20"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={`w-6 h-6 rounded-lg bg-gradient-to-tr ${preset.swatchClass} shrink-0 ring-1 ring-black/10 dark:ring-white/15`}
                />
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#111214] dark:text-zinc-100 truncate">
                  {preset.label}
                </div>
                <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                  {preset.description}
                </div>
              </div>
            </div>
            {isActive && (
              <Check className="w-3.5 h-3.5 text-[#111214] dark:text-zinc-100 shrink-0" />
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-2 text-sm font-medium text-zinc-700 dark:text-zinc-200 bg-white/90 dark:bg-[#121317]/90 backdrop-blur-md border border-zinc-200 dark:border-zinc-800 rounded-lg hover:border-zinc-400 dark:hover:border-zinc-600 hover:text-[#111214] dark:hover:text-white transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer ${
          compact ? 'px-3.5 py-2' : 'px-5 py-2.5'
        }`}
      >
        {activePreset.characterImage ? (
          <img
            src={activePreset.characterImage}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="w-4 h-4 rounded-full object-cover object-top ring-1 ring-black/15 dark:ring-white/25 shrink-0"
          />
        ) : (
          <span
            aria-hidden="true"
            className={`w-3.5 h-3.5 rounded-full bg-gradient-to-tr ${activePreset.swatchClass} ring-1 ring-black/10 dark:ring-white/20 shrink-0`}
          />
        )}
        <span>Theme</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            key="theme-quick-popover"
            role="dialog"
            aria-label="Animated Theme Settings"
            initial={
              prefersReducedMotion ? false : { opacity: 0, y: 8, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              prefersReducedMotion
                ? undefined
                : { opacity: 0, y: 6, scale: 0.98 }
            }
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 mt-2.5 w-80 max-w-[calc(100vw-2rem)] rounded-2xl bg-white/95 dark:bg-[#121317]/95 backdrop-blur-xl border border-zinc-200 dark:border-zinc-800 shadow-[0_24px_60px_-16px_rgba(17,18,20,0.24)] dark:shadow-[0_24px_64px_-16px_rgba(0,0,0,0.8)] p-4 space-y-3.5 z-50"
          >
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111214] dark:text-zinc-100">
                <Palette className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
                <span>Animated Theme</span>
              </div>
              <div className="inline-flex items-center gap-0.5 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => {
                    onThemeChange('light');
                    setOpen(false);
                  }}
                  aria-label="Light mode"
                  aria-pressed={theme === 'light'}
                  className={`inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors cursor-pointer ${
                    theme === 'light'
                      ? 'bg-white text-[#111214] shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onThemeChange('dark');
                    setOpen(false);
                  }}
                  aria-label="Dark mode"
                  aria-pressed={theme === 'dark'}
                  className={`inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors cursor-pointer ${
                    theme === 'dark'
                      ? 'bg-[#1B1D24] text-zinc-100 shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400 hover:text-[#111214] dark:hover:text-zinc-100'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="max-h-[320px] overflow-y-auto pr-1 space-y-1.5">
              <div className="px-1 text-xs font-semibold tracking-wide text-zinc-500 dark:text-zinc-400">
                Anime Editions
              </div>
              {renderPresetList(ANIME_THEME_LIST)}
            </div>

            <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                Ambient Motion
              </span>
              <div className="inline-flex items-center gap-1 p-0.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => onMotionEnabledChange(true)}
                  aria-pressed={motionEnabled}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    motionEnabled
                      ? 'bg-white dark:bg-[#1B1D24] text-[#111214] dark:text-zinc-100 shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => onMotionEnabledChange(false)}
                  aria-pressed={!motionEnabled}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    !motionEnabled
                      ? 'bg-white dark:bg-[#1B1D24] text-[#111214] dark:text-zinc-100 shadow-xs'
                      : 'text-zinc-500 dark:text-zinc-400'
                  }`}
                >
                  Still
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
