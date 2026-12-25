import React, { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { motion, useReducedMotion, useScroll, useSpring } from 'motion/react';

interface TopNavProps {
  brandName: string;
  onContactClick: () => void;
  onBrandClick?: () => void;
  themeSwitcher?: React.ReactNode;
}

const NAV_LINKS = [
  { label: 'Work', href: '#work' },
  { label: 'About', href: '#about' },
  { label: 'Credentials', href: '#credentials' },
  { label: 'Experience', href: '#experience' },
  { label: 'Feedback', href: '#feedback' },
  { label: 'Contact', href: '#contact' },
];

export const TopNav: React.FC<TopNavProps> = ({
  brandName,
  onContactClick,
  onBrandClick,
  themeSwitcher,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001,
  });

  return (
    <header className="sticky top-0 z-40 bg-[#FAFAFA]/88 dark:bg-[#09090B]/88 backdrop-blur-xl border-b border-zinc-200/80 dark:border-zinc-800/90 transition-colors duration-200">
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{ scaleX, backgroundColor: 'var(--theme-accent)' }}
          className="absolute inset-x-0 bottom-0 h-[1.5px] origin-left pointer-events-none transition-colors duration-500"
        />
      )}
      <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-element brand wordmark (touching opens owner verification) */}
        <a
          href="#top"
          onClick={(e) => {
            if (onBrandClick) {
              e.preventDefault();
              onBrandClick();
            }
          }}
          className="font-display text-lg font-bold tracking-tight text-[#111214] dark:text-zinc-100 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer select-none"
        >
          {brandName}
        </a>

        {/* Zone 2: 4 concise single-line text links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-zinc-600 dark:text-zinc-400"
        >
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="relative py-1 hover:text-[#111214] dark:hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[1.5px] after:w-0 after:bg-[#2563EB] dark:after:bg-blue-400 hover:after:w-full after:transition-all after:duration-200"
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Animated theme switcher + primary action */}
        <div className="flex items-center gap-2 shrink-0">
          {themeSwitcher}

          <button
            type="button"
            onClick={onContactClick}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Get in Touch
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation dropdown */}
      {mobileOpen && (
        <div className="md:hidden border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#121317] px-6 py-4 space-y-1">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className="block py-3 text-base font-medium text-zinc-800 dark:text-zinc-200 hover:text-[#2563EB] dark:hover:text-blue-400 border-b border-zinc-100 dark:border-zinc-800/80 last:border-b-0"
            >
              {item.label}
            </a>
          ))}
          <div className="pt-3">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onContactClick();
              }}
              className="w-full py-3 px-4 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors cursor-pointer"
            >
              Get in Touch
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
