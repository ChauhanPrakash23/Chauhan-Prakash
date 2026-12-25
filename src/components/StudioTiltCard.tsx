import React, { useRef } from 'react';
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from 'motion/react';

interface StudioTiltCardProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  elevateOnHover?: boolean;
  specularBorder?: boolean;
}

export const StudioTiltCard: React.FC<StudioTiltCardProps> = ({
  children,
  className = '',
  maxTilt = 3.2,
  elevateOnHover = false,
  specularBorder = false,
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.5);
  const sheenOpacity = useMotionValue(0);
  const hoverProgress = useMotionValue(0);

  const springConfig = { stiffness: 220, damping: 24, mass: 0.6 };
  const smoothX = useSpring(pointerX, springConfig);
  const smoothY = useSpring(pointerY, springConfig);
  const smoothSheen = useSpring(sheenOpacity, { stiffness: 180, damping: 22 });
  const smoothHover = useSpring(hoverProgress, {
    stiffness: 300,
    damping: 26,
    mass: 0.65,
  });

  const rotateY = useTransform(smoothX, [0, 1], [-maxTilt, maxTilt]);
  const rotateX = useTransform(smoothY, [0, 1], [maxTilt, -maxTilt]);
  const liftY = useTransform(smoothHover, [0, 1], [0, -6]);
  const liftScale = useTransform(smoothHover, [0, 1], [1, 1.01]);
  const ambientGlowOpacity = useTransform(smoothHover, [0, 1], [0, 0.72]);
  const ambientGlowScale = useTransform(smoothHover, [0, 1], [0.95, 1.01]);

  const glareX = useTransform(smoothX, [0, 1], [0, 100]);
  const glareY = useTransform(smoothY, [0, 1], [0, 100]);

  const specularBackground = useMotionTemplate`radial-gradient(480px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.22), rgba(37,99,235,0.06) 40%, transparent 72%)`;

  const borderHotspotBackground = useMotionTemplate`radial-gradient(240px circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.95) 0%, color-mix(in srgb, var(--theme-accent) 85%, white 15%) 24%, color-mix(in srgb, var(--theme-accent) 42%, transparent) 52%, transparent 78%)`;

  const handlePointerEnter = () => {
    if (prefersReducedMotion) return;
    hoverProgress.set(1);
    sheenOpacity.set(1);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    pointerX.set(Math.max(0, Math.min(1, x)));
    pointerY.set(Math.max(0, Math.min(1, y)));
    sheenOpacity.set(1);
    hoverProgress.set(1);
  };

  const handlePointerLeave = () => {
    pointerX.set(0.5);
    pointerY.set(0.5);
    sheenOpacity.set(0);
    hoverProgress.set(0);
  };

  return (
    <motion.div
      ref={cardRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={
        prefersReducedMotion
          ? undefined
          : {
              y: elevateOnHover ? liftY : 0,
              scale: elevateOnHover ? liftScale : 1,
              rotateX,
              rotateY,
              transformPerspective: 1100,
              transformStyle: 'preserve-3d',
            }
      }
      className={`group/tilt relative will-change-transform ${className}`}
    >
      {/* Ambient depth elevation shadow aura beneath the lifted card */}
      {!prefersReducedMotion && elevateOnHover && (
        <motion.div
          aria-hidden="true"
          style={{
            opacity: ambientGlowOpacity,
            scale: ambientGlowScale,
            background:
              'radial-gradient(85% 75% at 50% 60%, color-mix(in srgb, var(--theme-accent) 22%, transparent), rgba(17, 18, 20, 0.14) 55%, transparent 82%)',
          }}
          className="pointer-events-none absolute -inset-x-2 -bottom-3 top-3 rounded-[inherit] -z-10 blur-xl"
        />
      )}

      {children}

      {/* Physically reactive studio specular light reflection across card surface */}
      {!prefersReducedMotion && (
        <motion.div
          aria-hidden="true"
          style={{
            background: specularBackground,
            opacity: smoothSheen,
          }}
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-20 mix-blend-soft-light dark:mix-blend-screen"
        />
      )}

      {/* Masked 1.5px specular border glow: sweeping conic shimmer + pointer hotspot */}
      {!prefersReducedMotion && specularBorder && (
        <motion.div
          aria-hidden="true"
          style={{
            opacity: smoothHover,
            padding: '1.5px',
            WebkitMask:
              'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
            WebkitMaskComposite: 'xor',
            maskComposite: 'exclude',
          }}
          className="pointer-events-none absolute inset-0 rounded-[inherit] z-30 overflow-hidden"
        >
          <div
            className="animate-specular-border-sweep absolute left-1/2 top-1/2 w-[220%] aspect-square"
            style={{
              background:
                'conic-gradient(from 0deg, transparent 0deg, transparent 215deg, color-mix(in srgb, var(--theme-accent) 48%, transparent) 268deg, rgba(255,255,255,0.92) 308deg, color-mix(in srgb, var(--theme-accent) 68%, transparent) 338deg, transparent 360deg)',
            }}
          />
          <motion.div
            style={{ background: borderHotspotBackground }}
            className="absolute inset-0 rounded-[inherit]"
          />
        </motion.div>
      )}
    </motion.div>
  );
};
