import React, { useEffect, useId, useRef, useState } from 'react';
import { MessageSquare, X } from 'lucide-react';
import type { AnimatedThemeId } from '../types/portfolio';

interface CursorCharacterProps {
  enabled: boolean;
  movementMode?: 'moving' | 'fixed';
  themeId?: AnimatedThemeId;
  ownerName: string;
  isChatOpen: boolean;
  isAiThinking: boolean;
  onActivateChat: () => void;
  accentColor?: string;
  accentSoft?: string;
  accentDeep?: string;
  partnerImage?: string;
  partnerName?: string;
  partnerRole?: string;
}

interface AnimeCostumePalette {
  skin: string;
  skinShade: string;
  coat: string;
  coatShade: string;
  inner: string;
  sash: string;
  pants: string;
  boot: string;
  bootTrim: string;
  cape: string;
  hand: string;
  eyeIris: string;
  eyeGlow: string;
}

function getAnimeCostume(themeId?: AnimatedThemeId): AnimeCostumePalette {
  switch (themeId) {
    case 'onepiece':
      return {
        skin: '#F6C8A4',
        skinShade: '#DDA57F',
        coat: '#15803D',
        coatShade: '#14532D',
        inner: '#18181B',
        sash: '#DC2626',
        pants: '#111827',
        boot: '#1F2937',
        bootTrim: '#D97706',
        cape: '#166534',
        hand: '#F6C8A4',
        eyeIris: '#78350F',
        eyeGlow: '#FDE68A',
      };
    case 'dragonball':
      return {
        skin: '#F7C9A6',
        skinShade: '#DFA67E',
        coat: '#1D4ED8',
        coatShade: '#1E3A8A',
        inner: '#F8FAFC',
        sash: '#F59E0B',
        pants: '#1E40AF',
        boot: '#F8FAFC',
        bootTrim: '#F59E0B',
        cape: '#FACC15',
        hand: '#F8FAFC',
        eyeIris: '#06B6D4',
        eyeGlow: '#A5F3FC',
      };
    case 'sololeveling':
      return {
        skin: '#27272A',
        skinShade: '#18181B',
        coat: '#18181B',
        coatShade: '#09090B',
        inner: '#3B0764',
        sash: '#8B5CF6',
        pants: '#18181B',
        boot: '#27272A',
        bootTrim: '#A855F7',
        cape: '#DC2626',
        hand: '#27272A',
        eyeIris: '#A855F7',
        eyeGlow: '#F3E8FF',
      };
    case 'demonslayer':
    default:
      return {
        skin: '#FDE4D6',
        skinShade: '#F5C4AD',
        coat: '#18181B',
        coatShade: '#09090B',
        inner: '#F472B6',
        sash: '#E11D48',
        pants: '#27272A',
        boot: '#F472B6',
        bootTrim: '#FB7185',
        cape: '#EC4899',
        hand: '#FDE4D6',
        eyeIris: '#EC4899',
        eyeGlow: '#FBCFE8',
      };
  }
}

export const CursorCharacter: React.FC<CursorCharacterProps> = ({
  enabled,
  movementMode = 'moving',
  themeId,
  ownerName,
  isChatOpen,
  isAiThinking,
  onActivateChat,
  accentColor = '#2563EB',
  accentSoft = '#93C5FD',
  accentDeep = '#1D4ED8',
  partnerImage,
  partnerName,
  partnerRole,
}) => {
  const uid = useId().replace(/:/g, '');
  const isAnimeMode =
    themeId === 'onepiece' ||
    themeId === 'dragonball' ||
    themeId === 'sololeveling' ||
    themeId === 'demonslayer' ||
    Boolean(partnerImage);
  const costume = getAnimeCostume(themeId);

  const containerRef = useRef<HTMLDivElement>(null);
  const animeAuraRef = useRef<HTMLDivElement>(null);
  const bodyGroupRef = useRef<SVGGElement>(null);
  const headGroupRef = useRef<SVGGElement>(null);
  const antennaGroupRef = useRef<SVGGElement>(null);
  const leftPupilGroupRef = useRef<SVGGElement>(null);
  const rightPupilGroupRef = useRef<SVGGElement>(null);
  const leftLegRef = useRef<SVGGElement>(null);
  const rightLegRef = useRef<SVGGElement>(null);
  const leftArmRef = useRef<SVGGElement>(null);
  const rightArmRef = useRef<SVGGElement>(null);
  const scarfTailRef = useRef<SVGPathElement>(null);
  const shadowOuterRef = useRef<SVGEllipseElement>(null);
  const shadowInnerRef = useRef<SVGEllipseElement>(null);

  const [isBlinking, setIsBlinking] = useState(false);
  const [speech, setSpeech] = useState<string | null>(null);

  const speechTimeoutRef = useRef<number | null>(null);
  const hopProgressRef = useRef(0);
  const landingSquashRef = useRef(0);
  const isChatOpenRef = useRef(isChatOpen);
  const isAiThinkingRef = useRef(isAiThinking);
  const movementModeRef = useRef<'moving' | 'fixed'>(movementMode);
  const isAnimeModeRef = useRef(isAnimeMode);

  useEffect(() => {
    isChatOpenRef.current = isChatOpen;
  }, [isChatOpen]);

  useEffect(() => {
    isAiThinkingRef.current = isAiThinking;
  }, [isAiThinking]);

  useEffect(() => {
    movementModeRef.current = movementMode;
  }, [movementMode]);

  useEffect(() => {
    isAnimeModeRef.current = isAnimeMode;
  }, [isAnimeMode]);

  // Natural blinking rhythm across both anime character and studio bot
  useEffect(() => {
    if (!enabled) return;
    let blinkTimeout: number;
    let resetTimeout: number;

    const scheduleBlink = () => {
      const delay = 2400 + Math.random() * 2800;
      blinkTimeout = window.setTimeout(() => {
        setIsBlinking(true);
        resetTimeout = window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 125);
      }, delay);
    };

    scheduleBlink();
    return () => {
      window.clearTimeout(blinkTimeout);
      window.clearTimeout(resetTimeout);
    };
  }, [enabled]);

  // Frame-rate-independent spring locomotion, articulated leg/hand physics, & eye tracking
  useEffect(() => {
    if (!enabled) return;

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const startX = Math.max(92, window.innerWidth - 94);
    const startY = Math.max(128, window.innerHeight - 104);

    const state = {
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      mouseX: startX - 60,
      mouseY: startY - 30,
      hasPointerMoved: false,
      facing: -1, // -1 left, 1 right
      facingScale: -1,
      walkPhase: 0,
      idlePhase: 0,
      tilt: 0,
      antennaLag: 0,
      scarfLagX: -6,
      scarfLagY: 2,
      isOverInteractive: false,
      wasHopping: false,
    };

    if (containerRef.current) {
      const offsetX = isAnimeModeRef.current ? 46 : 42;
      const offsetY = isAnimeModeRef.current ? 58 : 48;
      containerRef.current.style.transform = `translate3d(${(state.x - offsetX).toFixed(
        1
      )}px, ${(state.y - offsetY).toFixed(1)}px, 0)`;
    }

    const updatePointer = (
      clientX: number,
      clientY: number,
      target: EventTarget | null
    ) => {
      state.mouseX = clientX;
      state.mouseY = clientY;
      state.hasPointerMoved = true;

      const el = target as HTMLElement | null;
      state.isOverInteractive = Boolean(
        el?.closest?.('a, button, input, textarea, select, [role="button"]')
      );
    };

    const handlePointerMove = (event: PointerEvent) => {
      updatePointer(event.clientX, event.clientY, event.target);
    };

    const handleMouseMove = (event: MouseEvent) => {
      updatePointer(event.clientX, event.clientY, event.target);
    };

    const handleResize = () => {
      state.x = Math.min(Math.max(58, state.x), window.innerWidth - 58);
      state.y = Math.min(Math.max(96, state.y), window.innerHeight - 62);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const chatOpen = isChatOpenRef.current;
      const aiThinking = isAiThinkingRef.current;
      const isFixedMode = movementModeRef.current === 'fixed';
      const animeActive = isAnimeModeRef.current;

      const rawDx = state.mouseX - state.x;
      const rawDy = state.mouseY - state.y;
      const rawDist = Math.hypot(rawDx, rawDy);

      let targetX = state.x;
      let targetY = state.y;

      if (chatOpen) {
        const panelWidth = Math.min(410, window.innerWidth - 32);
        targetX = Math.max(60, window.innerWidth - panelWidth - 72);
        targetY = Math.max(115, window.innerHeight - 98);
      } else if (isFixedMode) {
        targetX = Math.max(68, window.innerWidth - 82);
        targetY = Math.max(115, window.innerHeight - 98);
      } else if (!prefersReducedMotion && state.hasPointerMoved) {
        const comfortRadius = 88;
        if (rawDist > comfortRadius) {
          const pull = (rawDist - comfortRadius) / rawDist;
          targetX = state.x + rawDx * pull;
          targetY = state.y + rawDy * pull;
        }
      }

      targetX = Math.min(Math.max(58, targetX), window.innerWidth - 64);
      targetY = Math.min(Math.max(96, targetY), window.innerHeight - 72);

      const stiffness = 36;
      const damping = 9.5;
      const ax = (targetX - state.x) * stiffness - state.vx * damping;
      const ay = (targetY - state.y) * stiffness - state.vy * damping;

      if (!prefersReducedMotion) {
        state.vx += ax * dt;
        state.vy += ay * dt;
        state.x += state.vx * dt;
        state.y += state.vy * dt;
      } else {
        state.vx = 0;
        state.vy = 0;
      }

      const speed = Math.hypot(state.vx, state.vy);
      const isMoving = speed > 18;

      if (chatOpen && !isMoving) {
        state.facing = 1;
      } else if (Math.abs(state.vx) > 16) {
        state.facing = state.vx > 0 ? 1 : -1;
      } else if (Math.abs(rawDx) > 16) {
        state.facing = rawDx > 0 ? 1 : -1;
      }

      state.facingScale += (state.facing - state.facingScale) * (1 - Math.exp(-14 * dt));

      const desiredTilt =
        isFixedMode && !isMoving
          ? 0
          : Math.max(-13, Math.min(13, (state.vx / 420) * 13));
      state.tilt += (desiredTilt - state.tilt) * (1 - Math.exp(-12 * dt));

      const localForwardSpeed = state.vx * (state.facing >= 0 ? 1 : -1);

      const desiredAntennaLag = Math.max(
        -22,
        Math.min(22, -(localForwardSpeed / 360) * 20)
      );
      state.antennaLag += (desiredAntennaLag - state.antennaLag) * (1 - Math.exp(-9 * dt));

      const targetScarfX = Math.max(-16, Math.min(4, -(localForwardSpeed / 300) * 11 - 5));
      const targetScarfY = Math.max(-8, Math.min(10, -(state.vy / 300) * 6 + 2));
      state.scarfLagX += (targetScarfX - state.scarfLagX) * (1 - Math.exp(-10 * dt));
      state.scarfLagY += (targetScarfY - state.scarfLagY) * (1 - Math.exp(-10 * dt));

      state.idlePhase += dt * (aiThinking ? 7.5 : 3.1);
      if (isMoving) {
        state.walkPhase += dt * Math.min(24, 9.2 + speed * 0.036);
      } else {
        state.walkPhase *= Math.exp(-9 * dt);
      }

      let hopOffset = 0;
      let waveAngle = 0;
      let stretchY = 1;
      let stretchX = 1;

      if (hopProgressRef.current > 0) {
        state.wasHopping = true;
        hopProgressRef.current = Math.max(0, hopProgressRef.current - dt * 1.9);
        const p = 1 - hopProgressRef.current;
        const arcPeak = Math.sin(p * Math.PI);
        hopOffset = -arcPeak * 22;
        waveAngle = Math.sin(p * Math.PI * 4) * 34;
        stretchY = 1 + arcPeak * 0.08;
        stretchX = 1 - arcPeak * 0.06;
      } else if (state.wasHopping) {
        state.wasHopping = false;
        landingSquashRef.current = 1;
      }

      if (landingSquashRef.current > 0.01) {
        landingSquashRef.current *= Math.exp(-7 * dt);
        const sq = Math.sin(landingSquashRef.current * Math.PI) * 0.13;
        stretchY = 1 - sq;
        stretchX = 1 + sq * 0.85;
      }

      const strideSin = isMoving ? Math.sin(state.walkPhase) : 0;
      const strideCos = isMoving ? Math.cos(state.walkPhase) : 0;
      const bobY = isMoving
        ? -Math.abs(strideSin) * 5.6
        : Math.sin(state.idlePhase) * (aiThinking ? 3.2 : 1.8);

      const stepSquash = isMoving ? (1 - Math.abs(strideSin)) * 0.028 : 0;
      const finalScaleY = stretchY - stepSquash;
      const finalScaleX = stretchX + stepSquash * 0.75;

      if (containerRef.current) {
        const offsetX = animeActive ? 46 : 42;
        const offsetY = animeActive ? 58 : 48;
        containerRef.current.style.transform = `translate3d(${(state.x - offsetX).toFixed(
          1
        )}px, ${(state.y - offsetY).toFixed(1)}px, 0)`;
      }

      if (animeAuraRef.current) {
        const auraScale = aiThinking
          ? 1.15 + Math.sin(state.idlePhase * 1.4) * 0.07
          : isMoving
          ? 1.09 + Math.abs(strideSin) * 0.06
          : 1.0 + Math.sin(state.idlePhase * 0.8) * 0.04;
        const auraOpacity = aiThinking ? 0.68 : isMoving ? 0.52 : 0.3;
        animeAuraRef.current.style.transform = `scale(${auraScale.toFixed(3)})`;
        animeAuraRef.current.style.opacity = auraOpacity.toFixed(2);
      }

      const bodyPivotX = animeActive ? 48 : 38;
      const bodyPivotY = animeActive ? 74 : 54;

      if (bodyGroupRef.current) {
        const flipX =
          Math.abs(state.facingScale) < 0.16
            ? 0.16 * Math.sign(state.facingScale || 1)
            : state.facingScale;
        bodyGroupRef.current.setAttribute(
          'transform',
          `translate(${bodyPivotX}, ${(bodyPivotY + bobY + hopOffset).toFixed(2)}) rotate(${state.tilt.toFixed(
            2
          )}) scale(${(flipX * finalScaleX).toFixed(3)}, ${finalScaleY.toFixed(
            3
          )}) translate(-${bodyPivotX}, -${bodyPivotY})`
        );
      }

      if (headGroupRef.current) {
        const headPivotX = animeActive ? 48 : 38;
        const headPivotY = animeActive ? 47 : 30;
        const cursorLookTilt = state.hasPointerMoved
          ? Math.max(-7, Math.min(7, (rawDy / 280) * 6)) * (state.facing >= 0 ? 1 : -1)
          : 0;
        const headTilt = aiThinking
          ? Math.sin(state.idlePhase * 1.1) * 6.0
          : state.isOverInteractive
          ? -5.5
          : isMoving
          ? strideCos * 3.4
          : Math.sin(state.idlePhase * 0.65) * 1.8 + cursorLookTilt * 0.45;
        headGroupRef.current.setAttribute(
          'transform',
          `rotate(${headTilt.toFixed(2)} ${headPivotX} ${headPivotY})`
        );
      }

      if (antennaGroupRef.current) {
        const breeze = Math.sin(state.idlePhase * 1.5) * (aiThinking ? 7 : 2.8);
        const pivotX = animeActive ? 42 : 38;
        const pivotY = animeActive ? 16 : 15;
        antennaGroupRef.current.setAttribute(
          'transform',
          `rotate(${(state.antennaLag + breeze).toFixed(2)} ${pivotX} ${pivotY})`
        );
      }

      if (scarfTailRef.current) {
        const flutter =
          Math.sin(now * 0.011) * (isMoving ? 3.4 : 1.3) +
          Math.cos(now * 0.007) * 0.8;

        if (animeActive) {
          const tipX = 24 + state.scarfLagX * 1.1;
          const tipY = 74 + state.scarfLagY * 1.1 + flutter;
          const ctrlX = 30 + state.scarfLagX * 0.55;
          const ctrlY = 63 + state.scarfLagY * 0.45 - flutter * 0.4;
          scarfTailRef.current.setAttribute(
            'd',
            `M37 54 Q${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${tipX.toFixed(
              1
            )} ${tipY.toFixed(1)} Q${(ctrlX + 3).toFixed(1)} ${(
              ctrlY + 13
            ).toFixed(1)} 39 74 Z`
          );
        } else {
          const tipX = 25 + state.scarfLagX;
          const tipY = 43 + state.scarfLagY + flutter;
          const ctrlX = 26 + state.scarfLagX * 0.45;
          const ctrlY = 39 + state.scarfLagY * 0.5 - flutter * 0.35;
          scarfTailRef.current.setAttribute(
            'd',
            `M28 38.5 Q${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${tipX.toFixed(
              1
            )} ${tipY.toFixed(1)} Q${(ctrlX - 0.8).toFixed(1)} ${(
              ctrlY + 5.2
            ).toFixed(1)} 28 43 Z`
          );
        }
      }

      if (leftLegRef.current && rightLegRef.current) {
        const legPivotLeftX = animeActive ? 42 : 32;
        const legPivotRightX = animeActive ? 54 : 44;
        const legPivotY = animeActive ? 74 : 56;
        const strideAmp = animeActive ? 22 : 17;
        const liftAmp = animeActive ? 6.2 : 4.8;
        const swingAmp = animeActive ? 5.6 : 4.5;

        const leftLift = isMoving ? Math.max(0, -strideSin) * -liftAmp : 0;
        const leftSwingX = isMoving ? strideCos * swingAmp : 0;
        const leftRot = isMoving
          ? -strideCos * strideAmp
          : Math.sin(state.idlePhase * 0.6) * (animeActive ? 1.5 : 0);

        const rightLift = isMoving ? Math.max(0, strideSin) * -liftAmp : 0;
        const rightSwingX = isMoving ? -strideCos * swingAmp : 0;
        const rightRot = isMoving
          ? strideCos * strideAmp
          : -Math.sin(state.idlePhase * 0.6) * (animeActive ? 1.5 : 0);

        leftLegRef.current.setAttribute(
          'transform',
          `translate(${leftSwingX.toFixed(2)}, ${leftLift.toFixed(
            2
          )}) rotate(${leftRot.toFixed(1)} ${legPivotLeftX} ${legPivotY})`
        );
        rightLegRef.current.setAttribute(
          'transform',
          `translate(${rightSwingX.toFixed(2)}, ${rightLift.toFixed(
            2
          )}) rotate(${rightRot.toFixed(1)} ${legPivotRightX} ${legPivotY})`
        );
      }

      if (leftArmRef.current && rightArmRef.current) {
        const leftArmX = animeActive ? 35 : 25;
        const leftArmY = animeActive ? 57 : 43;
        const rightArmX = animeActive ? 61 : 51;
        const rightArmY = animeActive ? 57 : 43;

        const swing = isMoving
          ? strideSin * (animeActive ? 28 : 22)
          : Math.sin(state.idlePhase) * (animeActive ? 5.5 : 3.2);

        leftArmRef.current.setAttribute(
          'transform',
          `rotate(${(-swing).toFixed(2)} ${leftArmX} ${leftArmY})`
        );

        const rightRot =
          hopProgressRef.current > 0
            ? -62 + waveAngle
            : aiThinking && animeActive
            ? -22 + Math.sin(state.idlePhase * 1.4) * 14
            : swing;

        rightArmRef.current.setAttribute(
          'transform',
          `rotate(${rightRot.toFixed(2)} ${rightArmX} ${rightArmY})`
        );
      }

      if (shadowOuterRef.current && shadowInnerRef.current) {
        const liftFactor = Math.max(0.48, 1 + (bobY + hopOffset) / 46);
        const outerBase = animeActive ? 22 : 18;
        const innerBase = animeActive ? 12 : 10;
        shadowOuterRef.current.setAttribute('rx', (outerBase * liftFactor).toFixed(2));
        shadowOuterRef.current.setAttribute('opacity', (0.24 * liftFactor).toFixed(2));
        shadowInnerRef.current.setAttribute('rx', (innerBase * liftFactor).toFixed(2));
        shadowInnerRef.current.setAttribute('opacity', (0.32 * liftFactor).toFixed(2));
      }

      // Live eye/pupil tracking across both animated anime faces & studio bot
      if (leftPupilGroupRef.current || rightPupilGroupRef.current) {
        const lookDx = chatOpen && !isMoving ? 140 : rawDx;
        const lookDy = chatOpen && !isMoving ? -15 : rawDy;
        const lookMag = Math.hypot(lookDx, lookDy);
        const angle = Math.atan2(lookDy, lookDx);
        const maxLook = animeActive ? 1.85 : 2.6;
        const lookDist = Math.min(maxLook, lookMag / 48);
        const localLookX = Math.cos(angle) * lookDist * (state.facing >= 0 ? 1 : -1);
        const localLookY = Math.sin(angle) * lookDist;

        const pupilTransform = `translate(${localLookX.toFixed(2)}, ${localLookY.toFixed(
          2
        )})`;
        leftPupilGroupRef.current?.setAttribute('transform', pupilTransform);
        rightPupilGroupRef.current?.setAttribute('transform', pupilTransform);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
    };
  }, [enabled]);

  useEffect(() => {
    return () => {
      if (speechTimeoutRef.current) {
        window.clearTimeout(speechTimeoutRef.current);
      }
    };
  }, []);

  if (!enabled) return null;

  const firstName = ownerName.trim().split(/\s+/)[0] || 'this studio';
  const botShortLabel = isChatOpen
    ? 'Close AI'
    : partnerName
    ? `Ask ${partnerName.split(' ')[0]}`
    : 'Ask Portfolio AI';

  const handleCharacterClick = () => {
    hopProgressRef.current = 1;
    onActivateChat();

    setSpeech(
      isChatOpen
        ? 'Right here if you need me!'
        : partnerName
        ? `${partnerName}: Ask me anything about ${firstName}!`
        : `Ask me anything about ${firstName}!`
    );
    if (speechTimeoutRef.current) {
      window.clearTimeout(speechTimeoutRef.current);
    }
    speechTimeoutRef.current = window.setTimeout(() => {
      setSpeech(null);
    }, 2400);
  };

  return (
    <div
      aria-hidden="false"
      className="fixed inset-0 z-30 pointer-events-none overflow-hidden"
    >
      <div
        ref={containerRef}
        className="fixed top-0 left-0 will-change-transform flex flex-col items-center"
      >
        {speech && (
          <div className="absolute -top-11 left-1/2 -translate-x-1/2 whitespace-nowrap px-3.5 py-1.5 rounded-lg bg-[#111214]/95 dark:bg-zinc-100/95 text-white dark:text-zinc-950 text-xs font-medium shadow-lg backdrop-blur-md pointer-events-none border border-white/10 dark:border-black/10">
            {speech}
          </div>
        )}

        <button
          type="button"
          onClick={handleCharacterClick}
          aria-expanded={isChatOpen}
          aria-label={
            partnerName
              ? `Chat with ${partnerName} — ${firstName}'s Portfolio AI`
              : `Open ${firstName}'s Portfolio AI Assistant`
          }
          title={
            partnerName
              ? `${partnerName} (${partnerRole || 'Portfolio AI'}) — Click to chat`
              : 'Click to chat with Portfolio AI'
          }
          className="pointer-events-auto group relative flex flex-col items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] rounded-2xl transition-transform duration-150 hover:scale-105 active:scale-95"
        >
          {isAnimeMode ? (
            <div className="relative w-[92px] h-[110px] flex items-center justify-center">
              {/* Soft reactive anime aura behind walking character */}
              <div
                ref={animeAuraRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-2 rounded-full blur-md transition-opacity duration-200 will-change-transform"
                style={{
                  background: `radial-gradient(circle, ${accentSoft}85 0%, ${accentColor}45 55%, transparent 80%)`,
                }}
              />

              <svg
                viewBox="0 0 96 116"
                width="92"
                height="110"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="relative overflow-visible select-none drop-shadow-[0_12px_20px_rgba(17,18,20,0.22)] dark:drop-shadow-[0_14px_26px_rgba(0,0,0,0.68)]"
              >
                <defs>
                  <filter id={`anime-ao-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="2.8" />
                  </filter>

                  <linearGradient id={`anime-skin-${uid}`} x1="34" y1="16" x2="62" y2="48" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={costume.skin} />
                    <stop offset="100%" stopColor={costume.skinShade} />
                  </linearGradient>

                  <linearGradient id={`anime-coat-${uid}`} x1="34" y1="50" x2="62" y2="78" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={costume.coat} />
                    <stop offset="100%" stopColor={costume.coatShade} />
                  </linearGradient>

                  <linearGradient id={`saiyan-hair-${uid}`} x1="34" y1="2" x2="64" y2="28" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FEF08A" />
                    <stop offset="55%" stopColor="#FACC15" />
                    <stop offset="100%" stopColor="#CA8A04" />
                  </linearGradient>

                  <linearGradient id={`zoro-hair-${uid}`} x1="30" y1="8" x2="66" y2="30" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#22C55E" />
                    <stop offset="55%" stopColor="#15803D" />
                    <stop offset="100%" stopColor="#14532D" />
                  </linearGradient>

                  <linearGradient id={`igris-helm-${uid}`} x1="32" y1="10" x2="64" y2="46" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#3F3F46" />
                    <stop offset="55%" stopColor="#18181B" />
                    <stop offset="100%" stopColor="#09090B" />
                  </linearGradient>

                  <radialGradient id={`ki-orb-${uid}`} cx="40%" cy="35%" r="65%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="45%" stopColor={accentSoft} />
                    <stop offset="100%" stopColor={accentColor} />
                  </radialGradient>
                </defs>

                {/* Ground contact shadow reacting to jump & walk stride */}
                <ellipse
                  ref={shadowOuterRef}
                  cx="48"
                  cy="104"
                  rx="22"
                  ry="5.2"
                  fill="#09090B"
                  opacity="0.24"
                  filter={`url(#anime-ao-${uid})`}
                />
                <ellipse
                  ref={shadowInnerRef}
                  cx="48"
                  cy="104"
                  rx="12"
                  ry="2.8"
                  fill="#09090B"
                  opacity="0.32"
                />

                <g ref={bodyGroupRef}>
                  {/* Dynamic flowing cape / haori / sash */}
                  <path
                    ref={scarfTailRef}
                    d="M37 54 Q28 60 22 72 Q29 76 39 74 Z"
                    fill={costume.cape}
                    opacity="0.92"
                  />

                  {/* Back/Left Arm + Sculpted Hand */}
                  <g ref={leftArmRef}>
                    <path
                      d="M35 57 C28 60, 26 67, 29 73"
                      stroke={costume.coat}
                      strokeWidth="6.4"
                      strokeLinecap="round"
                    />
                    <circle cx="29.5" cy="74.5" r="3.6" fill={costume.hand} stroke="#111214" strokeWidth="0.6" />
                    <path
                      d="M27.2 76 L26.5 78.2 M29.5 76.5 L29.4 78.8 M31.5 75.8 L32.2 77.6"
                      stroke={costume.hand}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </g>

                  {/* Articulated Moving Left Leg & Boot */}
                  <g ref={leftLegRef}>
                    <rect x="38.5" y="74" width="7.4" height="14.5" rx="3.7" fill={costume.pants} />
                    <rect x="36.5" y="86" width="11.5" height="7.5" rx="3.6" fill={costume.boot} stroke="#09090B" strokeWidth="0.7" />
                    <path d="M38.5 87.8 H45.5" stroke={costume.bootTrim} strokeWidth="1.4" strokeLinecap="round" />
                  </g>

                  {/* Articulated Moving Right Leg & Boot */}
                  <g ref={rightLegRef}>
                    <rect x="50" y="74" width="7.4" height="14.5" rx="3.7" fill={costume.pants} />
                    <rect x="48.5" y="86" width="11.5" height="7.5" rx="3.6" fill={costume.boot} stroke="#09090B" strokeWidth="0.7" />
                    <path d="M50.5 87.8 H57.5" stroke={costume.bootTrim} strokeWidth="1.4" strokeLinecap="round" />
                  </g>

                  {/* Anime Outfit Torso */}
                  <rect
                    x="35"
                    y="51"
                    width="26"
                    height="25"
                    rx="9.5"
                    fill={`url(#anime-coat-${uid})`}
                    stroke="#09090B"
                    strokeOpacity="0.45"
                    strokeWidth="0.9"
                  />

                  {themeId === 'dragonball' ? (
                    <>
                      <path
                        d="M36 53 H60 L57 67 H39 Z"
                        fill="#F8FAFC"
                        stroke="#CBD5E1"
                        strokeWidth="0.8"
                      />
                      <rect x="38" y="52" width="6" height="4" rx="1.5" fill="#F59E0B" />
                      <rect x="52" y="52" width="6" height="4" rx="1.5" fill="#F59E0B" />
                      <rect x="36" y="67.5" width="24" height="4.2" rx="2" fill="#F59E0B" />
                    </>
                  ) : themeId === 'sololeveling' ? (
                    <>
                      <path d="M40 53 L48 63 L56 53" stroke="#A855F7" strokeWidth="1.8" fill="none" />
                      <circle cx="48" cy="60" r="2.8" fill={accentSoft} />
                      <rect x="35.5" y="68" width="25" height="4" rx="2" fill={costume.sash} />
                    </>
                  ) : themeId === 'onepiece' ? (
                    <>
                      <path d="M42 51 L48 62 L54 51 Z" fill={costume.skin} />
                      <rect x="35.5" y="67" width="25" height="6" rx="2.5" fill={costume.sash} />
                    </>
                  ) : (
                    <>
                      <path d="M42 51 L48 63 L54 51 Z" fill={costume.inner} />
                      <rect x="35.5" y="66.5" width="25" height="5.5" rx="2.2" fill={costume.sash} />
                      <rect x="44" y="67.5" width="8" height="3.5" rx="1.2" fill="#FDE047" opacity="0.85" />
                    </>
                  )}

                  {/* Front/Right Arm + Sculpted Hand + Signature Prop */}
                  <g ref={rightArmRef}>
                    <path
                      d="M61 57 C68 60, 70 67, 67 73"
                      stroke={costume.coatShade}
                      strokeWidth="6.4"
                      strokeLinecap="round"
                    />
                    {themeId === 'onepiece' && (
                      <g>
                        <line x1="62" y1="71" x2="77" y2="85" stroke="#E2E8F0" strokeWidth="2.4" strokeLinecap="round" />
                        <circle cx="65.5" cy="74.5" r="2.6" fill="#F59E0B" />
                      </g>
                    )}
                    {themeId === 'dragonball' && (
                      <circle cx="71" cy="74" r="5.5" fill={`url(#ki-orb-${uid})`} opacity="0.92" />
                    )}
                    {themeId === 'sololeveling' && (
                      <g>
                        <line x1="64" y1="72" x2="78" y2="84" stroke="#A855F7" strokeWidth="2.6" strokeLinecap="round" />
                        <line x1="64" y1="72" x2="78" y2="84" stroke="#F5D0FE" strokeWidth="1" strokeLinecap="round" />
                      </g>
                    )}
                    {themeId === 'demonslayer' && (
                      <circle cx="70" cy="73.5" r="4.2" fill={`url(#ki-orb-${uid})`} opacity="0.85" />
                    )}
                    <circle cx="66.5" cy="74.5" r="3.7" fill={costume.hand} stroke="#111214" strokeWidth="0.6" />
                    <path
                      d="M64.5 76 L64 78.2 M66.6 76.5 L66.6 78.8 M68.8 75.8 L69.5 77.6"
                      stroke={costume.hand}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </g>

                  {/* Drawn Animated Anime Head, Hair, Eyes & Expression */}
                  <g ref={headGroupRef}>
                    {/* Neck */}
                    <rect x="44" y="44" width="8" height="9" rx="3" fill={costume.skinShade} />

                    {/* Back Hair (for Nezuko flowing long dark hair behind head) */}
                    {themeId === 'demonslayer' && (
                      <g>
                        <path
                          d="M31 24 C27 33, 28 45, 32 52 L64 52 C68 45, 69 33, 65 24 Z"
                          fill="#18181B"
                        />
                        <path
                          d="M29 45 Q31 50 35 51 L34 45 Z M67 45 Q65 50 61 51 L62 45 Z"
                          fill="#FB923C"
                        />
                      </g>
                    )}

                    {/* Igris Sweeping Crimson Helmet Plume (sways dynamically via antennaGroupRef) */}
                    {themeId === 'sololeveling' && (
                      <g ref={antennaGroupRef}>
                        <path
                          d="M44 12 C32 2, 16 8, 13 24 C22 19, 32 18, 42 18 Z"
                          fill="#DC2626"
                        />
                        <path
                          d="M41 14 C31 7, 21 11, 18 20"
                          stroke="#FCA5A5"
                          strokeWidth="1.4"
                          strokeLinecap="round"
                          opacity="0.7"
                        />
                      </g>
                    )}

                    {/* Character Head / Face Contour */}
                    {themeId === 'sololeveling' ? (
                      <>
                        {/* Sleek Knight Helmet Dome + Jaw Visor */}
                        <path
                          d="M32 28 C32 16, 40 12, 48 12 C56 12, 64 16, 64 28 L61 42 L48 47 L35 42 Z"
                          fill={`url(#igris-helm-${uid})`}
                          stroke="#52525B"
                          strokeWidth="1.1"
                        />
                        {/* Silver Cheek Plates */}
                        <path d="M33 30 L40 35 L39 43 L35 41 Z" fill="#52525B" opacity="0.75" />
                        <path d="M63 30 L56 35 L57 43 L61 41 Z" fill="#52525B" opacity="0.75" />
                        {/* Dark Recessed Eye Visor Slit */}
                        <path
                          d="M36 27.5 L60 27.5 L58 34 L38 34 Z"
                          fill="#050507"
                          stroke="#7C3AED"
                          strokeOpacity="0.65"
                          strokeWidth="0.7"
                        />
                        {/* Armored Chin Breath Slits */}
                        <path
                          d="M45 38 L46 43 M48 38 L48 44 M51 38 L50 43"
                          stroke="#71717A"
                          strokeWidth="1.2"
                          strokeLinecap="round"
                        />
                      </>
                    ) : (
                      <>
                        {/* Ears */}
                        <ellipse cx="32.5" cy="31" rx="2.6" ry="3.8" fill={costume.skinShade} />
                        <ellipse cx="63.5" cy="31" rx="2.6" ry="3.8" fill={costume.skinShade} />
                        {/* Zoro 3 Gold Earrings */}
                        {themeId === 'onepiece' && (
                          <g fill="#FBBF24">
                            <circle cx="31.5" cy="33.5" r="0.9" />
                            <circle cx="31.8" cy="35.3" r="0.9" />
                            <circle cx="32.4" cy="36.9" r="0.9" />
                          </g>
                        )}
                        {/* Sculpted Anime Face & Jawline */}
                        <path
                          d="M33 27 C33 17, 40 14, 48 14 C56 14, 63 17, 63 27 C63 36.5, 56 44.5, 48 46 C40 44.5, 33 36.5, 33 27 Z"
                          fill={`url(#anime-skin-${uid})`}
                          stroke="#B47B56"
                          strokeOpacity="0.45"
                          strokeWidth="0.8"
                        />
                      </>
                    )}

                    {/* Eyes (with live cursor pupil tracking + natural blink) */}
                    {themeId === 'onepiece' ? (
                      <>
                        {/* Zoro Left Eye: Iconic Vertical Scar & Determined Squint */}
                        <path d="M40.5 23 L41.8 36" stroke="#B45309" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
                        <path d="M37.5 30 Q41 28.5 44.5 30" stroke="#18181B" strokeWidth="1.8" strokeLinecap="round" />
                        <path d="M37 26.2 L44.5 27.6" stroke="#14532D" strokeWidth="1.8" strokeLinecap="round" />

                        {/* Zoro Right Eye: Sharp Tracking Anime Eye */}
                        <path d="M51 27.6 L59 26" stroke="#14532D" strokeWidth="1.9" strokeLinecap="round" />
                        <g opacity={isBlinking ? 0 : 1}>
                          <ellipse cx="54.8" cy="30.5" rx="3.8" ry="3.2" fill="#FFFFFF" />
                          <g ref={rightPupilGroupRef}>
                            <circle cx="54.8" cy="30.5" r="2.2" fill="#18181B" />
                            <circle cx="54.8" cy="30.5" r="1.2" fill="#15803D" />
                            <circle cx="53.9" cy="29.6" r="0.75" fill="#FFFFFF" />
                          </g>
                        </g>
                        {isBlinking && (
                          <path d="M51 30.8 Q54.8 32.5 58.6 30.8" stroke="#18181B" strokeWidth="1.8" strokeLinecap="round" />
                        )}
                      </>
                    ) : themeId === 'sololeveling' ? (
                      <>
                        {/* Igris Glowing Monarch Knight Eyes */}
                        <g opacity={isBlinking ? 0.25 : 1}>
                          <g ref={leftPupilGroupRef}>
                            <polygon points="38.5,29.5 45,30.5 44,32.8 39,32" fill={costume.eyeIris} />
                            <circle cx="42" cy="31.1" r="1.05" fill={costume.eyeGlow} />
                          </g>
                          <g ref={rightPupilGroupRef}>
                            <polygon points="57.5,29.5 51,30.5 52,32.8 57,32" fill={costume.eyeIris} />
                            <circle cx="54" cy="31.1" r="1.05" fill={costume.eyeGlow} />
                          </g>
                        </g>
                      </>
                    ) : (
                      <>
                        {/* Vegeta / Nezuko Twin Expressive Tracking Anime Eyes */}
                        {themeId === 'dragonball' ? (
                          <>
                            <path d="M36.8 25.5 L44.8 27.6" stroke="#CA8A04" strokeWidth="2" strokeLinecap="round" />
                            <path d="M59.2 25.5 L51.2 27.6" stroke="#CA8A04" strokeWidth="2" strokeLinecap="round" />
                          </>
                        ) : (
                          <>
                            <path d="M37.5 26 Q41 24.5 44.5 26" stroke="#18181B" strokeWidth="1.3" strokeLinecap="round" />
                            <path d="M51.5 26 Q55 24.5 58.5 26" stroke="#18181B" strokeWidth="1.3" strokeLinecap="round" />
                          </>
                        )}

                        <g opacity={isBlinking ? 0 : 1}>
                          {/* Left Eye */}
                          <ellipse
                            cx="41.2"
                            cy="30.8"
                            rx={themeId === 'demonslayer' ? 4.2 : 3.7}
                            ry={themeId === 'demonslayer' ? 4.2 : 3.1}
                            fill="#FFFFFF"
                          />
                          <g ref={leftPupilGroupRef}>
                            <circle
                              cx="41.2"
                              cy="30.8"
                              r={themeId === 'demonslayer' ? 2.7 : 2.15}
                              fill={costume.eyeIris}
                            />
                            <circle cx="41.2" cy="31.1" r="1.15" fill="#111214" />
                            <circle cx="40.1" cy="29.6" r="0.95" fill="#FFFFFF" />
                            {themeId === 'demonslayer' && (
                              <circle cx="42.1" cy="32" r="0.55" fill={costume.eyeGlow} />
                            )}
                          </g>

                          {/* Right Eye */}
                          <ellipse
                            cx="54.8"
                            cy="30.8"
                            rx={themeId === 'demonslayer' ? 4.2 : 3.7}
                            ry={themeId === 'demonslayer' ? 4.2 : 3.1}
                            fill="#FFFFFF"
                          />
                          <g ref={rightPupilGroupRef}>
                            <circle
                              cx="54.8"
                              cy="30.8"
                              r={themeId === 'demonslayer' ? 2.7 : 2.15}
                              fill={costume.eyeIris}
                            />
                            <circle cx="54.8" cy="31.1" r="1.15" fill="#111214" />
                            <circle cx="53.7" cy="29.6" r="0.95" fill="#FFFFFF" />
                            {themeId === 'demonslayer' && (
                              <circle cx="55.7" cy="32" r="0.55" fill={costume.eyeGlow} />
                            )}
                          </g>
                        </g>

                        {isBlinking && (
                          <g>
                            <path d="M37.5 31 Q41.2 33 44.8 31" stroke="#18181B" strokeWidth="1.8" strokeLinecap="round" />
                            <path d="M51.2 31 Q54.8 33 58.5 31" stroke="#18181B" strokeWidth="1.8" strokeLinecap="round" />
                          </g>
                        )}
                      </>
                    )}

                    {/* Nose & Mouth / Bamboo Muzzle */}
                    {themeId !== 'sololeveling' && (
                      <path d="M48 34.5 L47.2 36.2 L48.6 36.4" stroke="#B47B56" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
                    )}

                    {themeId === 'demonslayer' ? (
                      <g>
                        {/* Nezuko Signature Green Bamboo Muzzle & Crimson Tie */}
                        <line x1="34" y1="38.5" x2="62" y2="38.5" stroke="#DC2626" strokeWidth="1.6" />
                        <rect x="40.5" y="37" width="15" height="5.2" rx="2.4" fill="#22C55E" stroke="#14532D" strokeWidth="0.9" />
                        <line x1="44.5" y1="37.2" x2="44.5" y2="42" stroke="#15803D" strokeWidth="0.9" />
                        <line x1="51.5" y1="37.2" x2="51.5" y2="42" stroke="#15803D" strokeWidth="0.9" />
                      </g>
                    ) : themeId !== 'sololeveling' ? (
                      <path
                        d={
                          themeId === 'onepiece'
                            ? 'M44 40 Q48.5 42.2 52.5 39.5'
                            : 'M44.5 40.2 Q48 42.5 52 39.6'
                        }
                        stroke="#8C4A32"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                      />
                    ) : null}

                    {/* Signature Hair Crown & Bangs */}
                    {themeId === 'onepiece' && (
                      <g ref={antennaGroupRef}>
                        {/* Zoro Spiky Moss-Green Marimo Hair + Bandana Knot */}
                        <path
                          d="M31 26 C30 15, 36 8, 44 10 L47 6 L51 10 C59 8, 66 15, 65 26 L61 21 L57 25 L52 19 L48 25 L43 19 L38 25 L35 21 Z"
                          fill={`url(#zoro-hair-${uid})`}
                        />
                        <path d="M31 22 Q23 19 20 24 Q27 25 32 24 Z" fill="#14532D" />
                      </g>
                    )}

                    {themeId === 'dragonball' && (
                      <g ref={antennaGroupRef}>
                        {/* Vegeta Iconic Towering Super Saiyan Flame-Spiky Hair + Widow's Peak */}
                        <path
                          d="M32 26 L29 14 L36 16 L36 5 L43 11 L48 1 L53 11 L60 5 L60 16 L67 14 L64 26 L58 20 L52 18 L48 24 L44 18 L38 20 Z"
                          fill={`url(#saiyan-hair-${uid})`}
                          stroke="#A16207"
                          strokeOpacity="0.6"
                          strokeWidth="0.8"
                        />
                      </g>
                    )}

                    {themeId === 'demonslayer' && (
                      <g>
                        {/* Nezuko Parted Dark Bangs + Cute Pink Kimono Ribbon */}
                        <path
                          d="M31 27 C31 15, 39 10, 48 10 C57 10, 65 15, 65 27 L60 22 L54 25 L48 19 L42 25 L36 22 Z"
                          fill="#18181B"
                        />
                        <g ref={antennaGroupRef}>
                          <path d="M35 16 L28 11 L30 19 Z" fill="#F43F5E" />
                          <path d="M35 16 L40 10 L39 18 Z" fill="#FB7185" />
                          <circle cx="35.5" cy="15.5" r="2.1" fill="#E11D48" />
                        </g>
                      </g>
                    )}
                  </g>
                </g>
              </svg>
            </div>
          ) : (
            <div className="relative w-[76px] h-[82px] flex items-center justify-center">
              <svg
                viewBox="0 0 76 84"
                width="76"
                height="84"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="overflow-visible select-none drop-shadow-[0_10px_18px_rgba(17,18,20,0.14)] dark:drop-shadow-[0_12px_22px_rgba(0,0,0,0.55)]"
              >
                <defs>
                  <filter id={`ao-blur-${uid}`} x="-40%" y="-40%" width="180%" height="180%">
                    <feGaussianBlur stdDeviation="2.6" />
                  </filter>

                  <linearGradient id={`head-ceramic-${uid}`} x1="20" y1="14" x2="54" y2="42" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="58%" stopColor="#F4F5F7" />
                    <stop offset="100%" stopColor="#DCE0E7" />
                  </linearGradient>

                  <linearGradient id={`torso-slate-${uid}`} x1="26" y1="36" x2="50" y2="62" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#2A2D34" />
                    <stop offset="45%" stopColor="#17191E" />
                    <stop offset="100%" stopColor="#0C0D10" />
                  </linearGradient>

                  <linearGradient id={`cobalt-studio-${uid}`} x1="24" y1="36" x2="52" y2="48" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor={accentSoft} />
                    <stop offset="45%" stopColor={accentColor} />
                    <stop offset="100%" stopColor={accentDeep} />
                  </linearGradient>

                  <linearGradient id={`visor-glass-${uid}`} x1="23" y1="21" x2="53" y2="36" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#1E232D" />
                    <stop offset="100%" stopColor="#0A0C10" />
                  </linearGradient>

                  <linearGradient id={`visor-glare-${uid}`} x1="24" y1="21" x2="40" y2="29" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
                    <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
                  </linearGradient>

                  <radialGradient id={`beacon-glow-${uid}`} cx="35%" cy="30%" r="70%">
                    <stop offset="0%" stopColor={accentSoft} />
                    <stop offset="55%" stopColor={accentColor} />
                    <stop offset="100%" stopColor={accentDeep} />
                  </radialGradient>
                </defs>

                <ellipse
                  ref={shadowOuterRef}
                  cx="38"
                  cy="75"
                  rx="18"
                  ry="4.5"
                  fill="#09090B"
                  opacity="0.2"
                  filter={`url(#ao-blur-${uid})`}
                />
                <ellipse
                  ref={shadowInnerRef}
                  cx="38"
                  cy="75"
                  rx="10"
                  ry="2.5"
                  fill="#09090B"
                  opacity="0.28"
                />

                <g ref={bodyGroupRef}>
                  <path
                    ref={scarfTailRef}
                    d="M28 38.5 Q22 40 16 44 Q21 46 28 43 Z"
                    fill={`url(#cobalt-studio-${uid})`}
                  />

                  <g ref={leftArmRef}>
                    <path
                      d="M25 43 C19 45, 18 50, 21 54"
                      stroke="#272A31"
                      strokeWidth="4.6"
                      strokeLinecap="round"
                    />
                  </g>

                  <g ref={leftLegRef}>
                    <rect x="29" y="56" width="6.5" height="9" rx="3.2" fill="#272A31" />
                    <rect x="27.5" y="61" width="9.5" height="6.2" rx="3.1" fill={`url(#cobalt-studio-${uid})`} />
                    <path d="M29.5 62.5 H34.5" stroke="#BFDBFE" strokeWidth="0.9" strokeLinecap="round" opacity="0.7" />
                  </g>

                  <g ref={rightLegRef}>
                    <rect x="40.5" y="56" width="6.5" height="9" rx="3.2" fill="#181A20" />
                    <rect x="39" y="61" width="9.5" height="6.2" rx="3.1" fill={`url(#torso-slate-${uid})`} />
                    <path d="M41 62.5 H46" stroke="#71717A" strokeWidth="0.9" strokeLinecap="round" opacity="0.55" />
                  </g>

                  <rect
                    x="25"
                    y="38"
                    width="26"
                    height="22"
                    rx="11"
                    fill={`url(#torso-slate-${uid})`}
                    stroke="#3F434D"
                    strokeWidth="1"
                  />
                  <path
                    d="M29 45 C29 42, 32 40, 38 40"
                    stroke="#FFFFFF"
                    strokeOpacity="0.16"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />

                  <rect
                    x="25.5"
                    y="37.5"
                    width="25"
                    height="5.5"
                    rx="2.75"
                    fill={`url(#cobalt-studio-${uid})`}
                  />

                  <g ref={rightArmRef}>
                    <path
                      d="M51 43 C57 45, 58 50, 55 54"
                      stroke="#181A20"
                      strokeWidth="4.6"
                      strokeLinecap="round"
                    />
                  </g>

                  <g ref={headGroupRef}>
                    <g ref={antennaGroupRef}>
                      <line
                        x1="38"
                        y1="15"
                        x2="38"
                        y2="8"
                        stroke="#3F434D"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                      <circle cx="38" cy="6.8" r="3.4" fill={`url(#beacon-glow-${uid})`} />
                      <circle cx="37" cy="5.7" r="1.05" fill="#FFFFFF" opacity="0.85" />
                    </g>

                    <rect
                      x="19"
                      y="14"
                      width="38"
                      height="26"
                      rx="13"
                      fill={`url(#head-ceramic-${uid})`}
                      stroke="#D4D4D8"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M27 16.5 H49"
                      stroke="#FFFFFF"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      opacity="0.9"
                    />

                    <rect
                      x="22.5"
                      y="19"
                      width="31"
                      height="16.5"
                      rx="8.25"
                      fill={`url(#visor-glass-${uid})`}
                      stroke="#272A32"
                      strokeWidth="0.9"
                    />
                    <path
                      d="M26 21.2 C30 19.8, 42 19.8, 48 21.5 C43 24, 31 24.5, 25 23.2 Z"
                      fill={`url(#visor-glare-${uid})`}
                    />

                    <g opacity={isBlinking ? 0 : 1}>
                      <g ref={leftPupilGroupRef}>
                        <circle cx="31.8" cy="27.2" r="3.2" fill={accentSoft} />
                        <circle cx="31.8" cy="27.2" r="2.1" fill={accentColor} />
                        <circle cx="30.9" cy="26.1" r="0.95" fill="#FFFFFF" />
                      </g>
                      <g ref={rightPupilGroupRef}>
                        <circle cx="44.2" cy="27.2" r="3.2" fill={accentSoft} />
                        <circle cx="44.2" cy="27.2" r="2.1" fill={accentColor} />
                        <circle cx="43.3" cy="26.1" r="0.95" fill="#FFFFFF" />
                      </g>
                    </g>

                    <g opacity={isBlinking ? 1 : 0}>
                      <path
                        d="M28.5 27.5 Q31.8 29.2 35 27.5"
                        stroke={accentSoft}
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                      <path
                        d="M41 27.5 Q44.2 29.2 47.5 27.5"
                        stroke={accentSoft}
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </g>

                    <path
                      d="M35.5 32.3 Q38 34.1 40.5 32.3"
                      stroke={accentSoft}
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      opacity="0.92"
                    />
                  </g>
                </g>
              </svg>
            </div>
          )}

          {/* Unified Ask Portfolio AI trigger tag attached cleanly to the companion */}
          <span className="mt-0.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#111214]/92 dark:bg-zinc-100/95 text-white dark:text-zinc-950 text-xs font-semibold tracking-tight shadow-md border border-white/15 dark:border-black/15 whitespace-nowrap">
            {isChatOpen ? (
              <X className="w-3 h-3" />
            ) : (
              <MessageSquare className="w-3 h-3" style={{ color: accentSoft }} />
            )}
            <span>{botShortLabel}</span>
          </span>
        </button>
      </div>
    </div>
  );
};
