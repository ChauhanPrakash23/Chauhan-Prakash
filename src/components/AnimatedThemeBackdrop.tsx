import React, { useEffect, useRef } from 'react';
import type { AnimatedThemeId } from '../types/portfolio';
import { ANIMATED_THEMES } from '../data/animatedThemes';
import type { ThemeMode } from './CustomizeDrawer';

interface AnimatedThemeBackdropProps {
  theme: ThemeMode;
  animatedTheme: AnimatedThemeId;
  motionEnabled: boolean;
}

interface DriftNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

interface SeaMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  isGold: boolean;
}

interface KiEmber {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  length: number;
  alpha: number;
  phase: number;
  isHotCore: boolean;
}

interface KiArc {
  x: number;
  y: number;
  angle: number;
  length: number;
  life: number;
  maxLife: number;
  seed: number;
}

interface ShadowWisp {
  x: number;
  y: number;
  vy: number;
  radius: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
}

interface ManaMote {
  x: number;
  y: number;
  vy: number;
  radius: number;
  alpha: number;
  phase: number;
  isCyan: boolean;
}

interface FlameSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  isWater: boolean;
}

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const AnimatedThemeBackdrop: React.FC<AnimatedThemeBackdropProps> = ({
  theme,
  animatedTheme,
  motionEnabled,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);
  const characterLayerRef = useRef<HTMLDivElement>(null);

  const config = ANIMATED_THEMES[animatedTheme];
  const orbs = theme === 'dark' ? config.darkOrbs : config.lightOrbs;

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const isLive = motionEnabled && !prefersReducedMotion;
    const isDark = theme === 'dark';

    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d') ?? null;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas && ctx) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();

    const pointer = {
      targetX: width * 0.65,
      targetY: height * 0.3,
      x: width * 0.65,
      y: height * 0.3,
      active: false,
    };

    const handlePointerMove = (event: PointerEvent) => {
      pointer.targetX = event.clientX;
      pointer.targetY = event.clientY;
      pointer.active = true;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const rgb = isDark ? config.particleDark : config.particleLight;
    const rgb2 = isDark
      ? config.secondaryParticleDark ?? config.particleDark
      : config.secondaryParticleLight ?? config.particleLight;

    // -------------------------------------------------------------------------
    // State initialization per effectMode
    // -------------------------------------------------------------------------
    const nodeCount = Math.max(18, Math.min(34, Math.floor(width / 48)));
    const nodes: DriftNode[] = Array.from({ length: nodeCount }, (_, i) => ({
      x: seededRand(i + 1) * width,
      y: seededRand(i + 101) * height,
      vx: (seededRand(i + 201) - 0.5) * 16,
      vy: (seededRand(i + 301) - 0.5) * 14,
      radius: 1.2 + seededRand(i + 401) * 1.4,
      alpha: 0.22 + seededRand(i + 501) * 0.35,
    }));

    const seaMotes: SeaMote[] = Array.from({ length: 46 }, (_, i) => ({
      x: seededRand(i + 11) * width,
      y: seededRand(i + 71) * height,
      vx: 8 + seededRand(i + 131) * 18,
      vy: -6 - seededRand(i + 191) * 10,
      radius: 1 + seededRand(i + 251) * 2.2,
      alpha: 0.22 + seededRand(i + 311) * 0.45,
      phase: seededRand(i + 371) * Math.PI * 2,
      isGold: i % 4 === 0,
    }));

    const kiEmbers: KiEmber[] = Array.from({ length: 64 }, (_, i) => ({
      x: seededRand(i + 21) * width,
      y: seededRand(i + 81) * height,
      vy: -(48 + seededRand(i + 141) * 92),
      vx: (seededRand(i + 201) - 0.5) * 22,
      size: 1.2 + seededRand(i + 261) * 2.4,
      length: 10 + seededRand(i + 321) * 24,
      alpha: 0.26 + seededRand(i + 381) * 0.52,
      phase: seededRand(i + 441) * Math.PI * 2,
      isHotCore: i % 3 === 0,
    }));

    const kiArcs: KiArc[] = Array.from({ length: 5 }, (_, i) => ({
      x: (0.12 + seededRand(i + 9) * 0.76) * width,
      y: (0.28 + seededRand(i + 19) * 0.62) * height,
      angle: -Math.PI / 2 + (seededRand(i + 29) - 0.5) * 1.1,
      length: 55 + seededRand(i + 39) * 75,
      life: seededRand(i + 49) * 0.35,
      maxLife: 0.24 + seededRand(i + 59) * 0.28,
      seed: i + 1,
    }));

    const shadowWisps: ShadowWisp[] = Array.from({ length: 18 }, (_, i) => ({
      x: seededRand(i + 31) * width,
      y: height * (0.45 + seededRand(i + 91) * 0.62),
      vy: -(16 + seededRand(i + 151) * 24),
      radius: 75 + seededRand(i + 211) * 110,
      swayAmp: 14 + seededRand(i + 271) * 24,
      swayFreq: 0.5 + seededRand(i + 331) * 0.7,
      phase: seededRand(i + 391) * Math.PI * 2,
      alpha: 0.08 + seededRand(i + 451) * 0.1,
    }));

    const manaMotes: ManaMote[] = Array.from({ length: 54 }, (_, i) => ({
      x: seededRand(i + 41) * width,
      y: seededRand(i + 101) * height,
      vy: -(18 + seededRand(i + 161) * 38),
      radius: 1.1 + seededRand(i + 221) * 2.1,
      alpha: 0.28 + seededRand(i + 281) * 0.5,
      phase: seededRand(i + 341) * Math.PI * 2,
      isCyan: i % 4 === 0,
    }));

    const flameSparks: FlameSpark[] = Array.from({ length: 52 }, (_, i) => ({
      x: seededRand(i + 51) * width,
      y: seededRand(i + 111) * height,
      vx: 16 + seededRand(i + 171) * 26,
      vy: -(14 + seededRand(i + 231) * 30),
      size: 1.1 + seededRand(i + 291) * 2.2,
      alpha: 0.25 + seededRand(i + 351) * 0.5,
      phase: seededRand(i + 411) * Math.PI * 2,
      isWater: i % 3 === 0,
    }));

    // -------------------------------------------------------------------------
    // Render helpers for each mode (used for both Live & Still frames)
    // -------------------------------------------------------------------------
    const drawOceanScene = (t: number, dt: number, live: boolean) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // Subtle horizon sunset / treasure warmth on the right
      const horizonGrad = ctx.createRadialGradient(
        width * 0.82,
        height * 0.18,
        10,
        width * 0.82,
        height * 0.18,
        Math.max(width, height) * 0.45
      );
      horizonGrad.addColorStop(
        0,
        isDark ? 'rgba(251, 191, 36, 0.11)' : 'rgba(245, 158, 11, 0.1)'
      );
      horizonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = horizonGrad;
      ctx.fillRect(0, 0, width, height);

      // Three layered realistic Grand Line ocean swells near the lower canvas
      const waveLayers = [
        {
          baseY: height * 0.74,
          amp: 18,
          freq: 0.0042,
          speed: 0.55,
          fillAlpha: isDark ? 0.13 : 0.075,
          crestAlpha: isDark ? 0.34 : 0.24,
          color: rgb,
        },
        {
          baseY: height * 0.81,
          amp: 22,
          freq: 0.0055,
          speed: -0.78,
          fillAlpha: isDark ? 0.17 : 0.095,
          crestAlpha: isDark ? 0.42 : 0.28,
          color: rgb,
        },
        {
          baseY: height * 0.89,
          amp: 15,
          freq: 0.0072,
          speed: 1.05,
          fillAlpha: isDark ? 0.21 : 0.115,
          crestAlpha: isDark ? 0.52 : 0.34,
          color: rgb,
        },
      ];

      const pointerInfluenceX = pointer.active ? pointer.x : width * 0.5;
      const step = Math.max(18, Math.floor(width / 46));

      waveLayers.forEach((layer, idx) => {
        ctx.beginPath();
        const points: Array<{ x: number; y: number }> = [];
        for (let x = -20; x <= width + 20; x += step) {
          const distWake = Math.abs(x - pointerInfluenceX);
          const wakeLift =
            live && pointer.active && distWake < 220
              ? Math.sin((1 - distWake / 220) * Math.PI) * 8
              : 0;
          const y =
            layer.baseY +
            Math.sin(x * layer.freq + t * layer.speed + idx * 1.4) * layer.amp +
            Math.cos(x * layer.freq * 1.8 - t * layer.speed * 0.7) *
              (layer.amp * 0.35) -
            wakeLift;
          points.push({ x, y });
        }

        if (points.length === 0) return;

        ctx.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) {
          const prev = points[i - 1];
          const curr = points[i];
          const midX = (prev.x + curr.x) / 2;
          const midY = (prev.y + curr.y) / 2;
          ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
        }
        const last = points[points.length - 1];
        ctx.lineTo(last.x, last.y);

        // Specular sea-foam crest stroke
        ctx.strokeStyle = `rgba(${layer.color}, ${layer.crestAlpha})`;
        ctx.lineWidth = idx === 2 ? 1.6 : 1.2;
        ctx.stroke();

        // Translucent ocean body fill down to bottom edge
        ctx.lineTo(width + 20, height + 20);
        ctx.lineTo(-20, height + 20);
        ctx.closePath();

        const bodyGrad = ctx.createLinearGradient(
          0,
          layer.baseY - layer.amp,
          0,
          height
        );
        bodyGrad.addColorStop(
          0,
          `rgba(${layer.color}, ${layer.fillAlpha.toFixed(3)})`
        );
        bodyGrad.addColorStop(
          1,
          `rgba(${layer.color}, ${(layer.fillAlpha * 1.45).toFixed(3)})`
        );
        ctx.fillStyle = bodyGrad;
        ctx.fill();
      });

      // Sea mist & golden horizon sparkles
      for (const m of seaMotes) {
        if (live) {
          m.x += m.vx * dt;
          m.y += m.vy * dt + Math.sin(t * 1.8 + m.phase) * 5 * dt;
          if (m.x > width + 20) m.x = -20;
          if (m.y < -20) {
            m.y = height * (0.68 + seededRand(m.phase) * 0.3);
            m.x = seededRand(m.phase + t) * width;
          }
        }
        const twinkle = 0.65 + 0.35 * Math.sin(t * 2.4 + m.phase);
        const alpha = m.alpha * twinkle * (isDark ? 0.85 : 0.62);
        const c = m.isGold ? rgb2 : rgb;

        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${c}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
    };

    const drawKiArc = (arc: KiArc, alphaMultiplier: number) => {
      if (!ctx) return;
      const segments = 6;
      let cx = arc.x;
      let cy = arc.y;

      ctx.beginPath();
      ctx.moveTo(cx, cy);

      for (let s = 1; s <= segments; s++) {
        const progress = s / segments;
        const jitter =
          (seededRand(arc.seed * 17 + s * 31) - 0.5) * 18 * (1 - progress * 0.2);
        const stepLen = arc.length / segments;
        const nx =
          arc.x +
          Math.cos(arc.angle) * stepLen * s +
          Math.cos(arc.angle + Math.PI / 2) * jitter;
        const ny =
          arc.y +
          Math.sin(arc.angle) * stepLen * s +
          Math.sin(arc.angle + Math.PI / 2) * jitter;
        ctx.lineTo(nx, ny);
        cx = nx;
        cy = ny;
      }

      const arcColor = isDark ? '254, 240, 138' : '234, 88, 12';
      const glowAlpha = (isDark ? 0.55 : 0.36) * alphaMultiplier;
      ctx.strokeStyle = `rgba(${arcColor}, ${glowAlpha.toFixed(3)})`;
      ctx.lineWidth = isDark ? 1.5 : 1.3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Secondary crisp inner filament
      ctx.strokeStyle = `rgba(${rgb2}, ${(glowAlpha * 0.7).toFixed(3)})`;
      ctx.lineWidth = 0.7;
      ctx.stroke();
    };

    const drawAuraScene = (t: number, dt: number, live: boolean) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // Rising Saiyan golden ki ground glow
      const pulse = live ? 0.88 + 0.12 * Math.sin(t * 2.6) : 0.95;
      const baseGlow = ctx.createLinearGradient(0, height * 0.62, 0, height);
      baseGlow.addColorStop(0, 'rgba(0, 0, 0, 0)');
      baseGlow.addColorStop(
        0.65,
        `rgba(${rgb}, ${(isDark ? 0.08 * pulse : 0.05 * pulse).toFixed(3)})`
      );
      baseGlow.addColorStop(
        1,
        `rgba(${rgb2}, ${(isDark ? 0.16 * pulse : 0.09 * pulse).toFixed(3)})`
      );
      ctx.fillStyle = baseGlow;
      ctx.fillRect(0, height * 0.6, width, height * 0.4);

      // Upward-surging golden plasma embers with kinetic velocity streaks
      for (const e of kiEmbers) {
        if (live) {
          e.y += e.vy * dt;
          e.x += (e.vx + Math.sin(t * 3.1 + e.phase) * 14) * dt;

          if (pointer.active) {
            const dx = e.x - pointer.x;
            const dy = e.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 10 && dist < 170) {
              const push = ((170 - dist) / 170) * 65 * dt;
              e.x += (dx / dist) * push;
              e.y -= push * 0.6;
            }
          }

          if (e.y < -40) {
            e.y = height + 20 + seededRand(e.phase + t) * 40;
            e.x = seededRand(e.phase * 7 + t) * width;
          }
          if (e.x < -30) e.x = width + 30;
          if (e.x > width + 30) e.x = -30;
        }

        const flicker = 0.68 + 0.32 * Math.sin(t * 5 + e.phase);
        const alpha = e.alpha * flicker * (isDark ? 0.85 : 0.64);
        const color = e.isHotCore ? rgb2 : rgb;

        // Vertical ki energy streak
        const grad = ctx.createLinearGradient(e.x, e.y, e.x, e.y + e.length);
        grad.addColorStop(0, `rgba(${color}, ${alpha.toFixed(3)})`);
        grad.addColorStop(1, `rgba(${color}, 0)`);
        ctx.beginPath();
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.x - e.vx * 0.08, e.y + e.length);
        ctx.strokeStyle = grad;
        ctx.lineWidth = e.size;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Luminous ember head
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.size * 0.85, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${color}, ${Math.min(1, alpha * 1.15).toFixed(3)})`;
        ctx.fill();
      }

      // Crackling electric ki arcs
      for (const arc of kiArcs) {
        if (live) {
          arc.life += dt;
          if (arc.life >= arc.maxLife) {
            arc.life = 0;
            arc.maxLife = 0.22 + Math.random() * 0.35;
            arc.seed = Math.floor(Math.random() * 1000);
            if (pointer.active && Math.random() < 0.45) {
              arc.x = pointer.x + (Math.random() - 0.5) * 180;
              arc.y = pointer.y + (Math.random() - 0.5) * 180;
            } else {
              arc.x = (0.08 + Math.random() * 0.84) * width;
              arc.y = (0.35 + Math.random() * 0.58) * height;
            }
            arc.angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
            arc.length = 45 + Math.random() * 80;
          }
          const env = Math.sin((arc.life / arc.maxLife) * Math.PI);
          drawKiArc(arc, env);
        } else {
          drawKiArc(arc, 0.72);
        }
      }
    };

    const drawShadowScene = (t: number, dt: number, live: boolean) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // Abyssal lower shadow veil
      const veilGrad = ctx.createLinearGradient(0, height * 0.52, 0, height);
      veilGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      veilGrad.addColorStop(
        1,
        isDark ? 'rgba(88, 28, 135, 0.22)' : 'rgba(109, 40, 217, 0.08)'
      );
      ctx.fillStyle = veilGrad;
      ctx.fillRect(0, height * 0.5, width, height * 0.5);

      // Billowing dark-violet Shadow Monarch smoke plumes
      for (const w of shadowWisps) {
        if (live) {
          w.y += w.vy * dt;
          if (w.y < -w.radius) {
            w.y = height + w.radius * 0.75;
            w.x = seededRand(w.phase + t) * width;
          }
        }
        const swayX =
          w.x + Math.sin(t * w.swayFreq + w.phase) * w.swayAmp;
        const plumeGrad = ctx.createRadialGradient(
          swayX,
          w.y,
          w.radius * 0.08,
          swayX,
          w.y,
          w.radius
        );
        const coreAlpha = w.alpha * (isDark ? 1.15 : 0.68);
        plumeGrad.addColorStop(
          0,
          `rgba(${rgb}, ${coreAlpha.toFixed(3)})`
        );
        plumeGrad.addColorStop(
          0.55,
          `rgba(${isDark ? '49, 46, 129' : rgb2}, ${(coreAlpha * 0.45).toFixed(3)})`
        );
        plumeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.beginPath();
        ctx.arc(swayX, w.y, w.radius, 0, Math.PI * 2);
        ctx.fillStyle = plumeGrad;
        ctx.fill();
      }

      // Rising violet & ice-cyan abyssal mana motes
      for (const m of manaMotes) {
        if (live) {
          m.y += m.vy * dt;
          m.x += Math.sin(t * 1.9 + m.phase) * 16 * dt;

          if (pointer.active) {
            const dx = pointer.x - m.x;
            const dy = pointer.y - m.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 28 && dist < 190) {
              const swirl = ((190 - dist) / 190) * 26 * dt;
              m.x += (-dy / dist) * swirl;
              m.y += (dx / dist) * swirl * 0.4;
            }
          }

          if (m.y < -24) {
            m.y = height + 20;
            m.x = seededRand(m.phase * 5 + t) * width;
          }
        }

        const pulse = 0.62 + 0.38 * Math.sin(t * 2.8 + m.phase);
        const alpha = m.alpha * pulse * (isDark ? 0.9 : 0.62);
        const c = m.isCyan ? rgb2 : rgb;

        // Soft mana halo
        const halo = ctx.createRadialGradient(
          m.x,
          m.y,
          0,
          m.x,
          m.y,
          m.radius * 4.2
        );
        halo.addColorStop(0, `rgba(${c}, ${(alpha * 0.65).toFixed(3)})`);
        halo.addColorStop(1, `rgba(${c}, 0)`);
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius * 4.2, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.fill();

        // Core mote
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${c}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
    };

    const drawFlameScene = (t: number, dt: number, live: boolean) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      // Hinokami Sun-Breathing ribbon + Water-Breathing counter-ribbon
      const drawRibbon = (
        baseYRatio: number,
        amp: number,
        freq: number,
        speed: number,
        phaseOffset: number,
        colorRgb: string,
        alphaScale: number
      ) => {
        const layers = [
          { width: 22, alpha: 0.055 * alphaScale },
          { width: 9, alpha: 0.12 * alphaScale },
          { width: 2.2, alpha: 0.34 * alphaScale },
        ];
        const step = Math.max(20, Math.floor(width / 42));
        const pts: Array<{ x: number; y: number }> = [];

        for (let x = -20; x <= width + 20; x += step) {
          const pointerBend =
            live && pointer.active
              ? Math.exp(-Math.pow((x - pointer.x) / 260, 2)) *
                ((pointer.y - height * baseYRatio) * 0.12)
              : 0;
          const y =
            height * baseYRatio +
            Math.sin(x * freq + t * speed + phaseOffset) * amp +
            Math.cos(x * freq * 1.9 - t * speed * 0.8) * (amp * 0.35) -
            (x / width) * (height * 0.16) +
            pointerBend;
          pts.push({ x, y });
        }

        if (pts.length < 2) return;

        for (const stroke of layers) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length; i++) {
            const prev = pts[i - 1];
            const curr = pts[i];
            ctx.quadraticCurveTo(
              prev.x,
              prev.y,
              (prev.x + curr.x) / 2,
              (prev.y + curr.y) / 2
            );
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x, last.y);
          ctx.strokeStyle = `rgba(${colorRgb}, ${stroke.alpha.toFixed(3)})`;
          ctx.lineWidth = stroke.width;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      };

      const intensity = isDark ? 1.0 : 0.65;
      drawRibbon(0.78, 42, 0.0038, 0.9, 0.4, rgb, intensity);
      drawRibbon(0.84, 34, 0.0045, -0.75, 2.2, rgb2, intensity * 0.9);
      drawRibbon(0.68, 28, 0.0032, 0.65, 1.5, isDark ? '251, 146, 60' : '234, 88, 12', intensity * 0.85);

      // Glowing Hinokami embers & cool water-mist droplets
      for (const s of flameSparks) {
        if (live) {
          s.x += s.vx * dt;
          s.y += s.vy * dt + Math.sin(t * 2.7 + s.phase) * 10 * dt;
          if (s.x > width + 24) s.x = -24;
          if (s.y < -24) {
            s.y = height + 20;
            s.x = seededRand(s.phase + t) * width;
          }
        }
        const flicker = 0.64 + 0.36 * Math.sin(t * 3.8 + s.phase);
        const alpha = s.alpha * flicker * (isDark ? 0.88 : 0.64);
        const c = s.isWater ? rgb2 : rgb;

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${c}, ${alpha.toFixed(3)})`;
        ctx.fill();
      }
    };

    const drawConstellationScene = (dt: number, live: boolean) => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);

      const lineAlphaCap = isDark ? 0.16 : 0.11;
      const dotAlphaScale = isDark ? 0.72 : 0.52;

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (live) {
          n.x += n.vx * dt;
          n.y += n.vy * dt;

          if (n.x < -20) n.x = width + 20;
          if (n.x > width + 20) n.x = -20;
          if (n.y < -20) n.y = height + 20;
          if (n.y > height + 20) n.y = -20;

          if (pointer.active) {
            const dx = pointer.x - n.x;
            const dy = pointer.y - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 32 && dist < 210) {
              const pull = ((210 - dist) / 210) * 10 * dt;
              n.x += (dx / dist) * pull;
              n.y += (dy / dist) * pull;
            }
          }
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dist = Math.hypot(n.x - m.x, n.y - m.y);
          if (dist < 155) {
            const strength = (1 - dist / 155) * lineAlphaCap;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = `rgba(${rgb}, ${strength.toFixed(3)})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${(n.alpha * dotAlphaScale).toFixed(3)})`;
        ctx.fill();
      }
    };

    const drawFrame = (t: number, dt: number, live: boolean) => {
      switch (config.effectMode) {
        case 'ocean':
          drawOceanScene(t, dt, live);
          break;
        case 'aura':
          drawAuraScene(t, dt, live);
          break;
        case 'shadow':
          drawShadowScene(t, dt, live);
          break;
        case 'flame':
          drawFlameScene(t, dt, live);
          break;
        default:
          drawConstellationScene(dt, live);
          break;
      }
    };

    // Still mode renders a rich deterministic frozen artwork frame with zero rAF loop
    if (!isLive) {
      drawFrame(2.4, 0, false);
      return () => {
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', handlePointerMove);
      };
    }

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const smooth = 1 - Math.exp(-5.5 * dt);
      pointer.x += (pointer.targetX - pointer.x) * smooth;
      pointer.y += (pointer.targetY - pointer.y) * smooth;

      if (spotlightRef.current) {
        spotlightRef.current.style.transform = `translate3d(${(
          pointer.x - 320
        ).toFixed(1)}px, ${(pointer.y - 320).toFixed(1)}px, 0)`;
      }

      if (characterLayerRef.current) {
        const normX = (pointer.x / Math.max(1, width) - 0.5) * -14;
        const normY = (pointer.y / Math.max(1, height) - 0.5) * -10;
        const breatheY = Math.sin(elapsed * 0.9) * 5;
        characterLayerRef.current.style.transform = `translate3d(${normX.toFixed(
          2
        )}px, ${(normY + breatheY).toFixed(2)}px, 0) scale(1.03)`;
      }

      drawFrame(elapsed, dt, true);
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, [theme, animatedTheme, motionEnabled, config]);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
    >
      {/* Crisp 4K anime character backdrop layer (Live parallax vs. locked Still clarity) */}
      {config.characterImage && (
        <div className="absolute inset-0 overflow-hidden">
          <div
            ref={characterLayerRef}
            className="absolute inset-0 will-change-transform"
            style={{
              transform: motionEnabled
                ? 'translate3d(0px, 0px, 0) scale(1.03)'
                : 'translate3d(0px, 0px, 0) scale(1)',
            }}
          >
            <img
              src={config.characterImage}
              alt={config.characterAlt || config.label}
              referrerPolicy="no-referrer"
              decoding="async"
              fetchPriority="high"
              className="w-full h-full object-cover object-[76%_top] md:object-right-top contrast-[1.06] saturate-[1.08] brightness-[1.02] opacity-[0.86] dark:opacity-[0.76] transition-opacity duration-500"
            />
          </div>

          {/* Left-side & edge readability veil preserving hero typography contrast while keeping character ultra-crisp */}
          <div
            className="absolute inset-0 transition-opacity duration-500"
            style={{
              background:
                theme === 'dark'
                  ? 'linear-gradient(90deg, rgba(9,9,11,0.94) 0%, rgba(9,9,11,0.80) 36%, rgba(9,9,11,0.22) 66%, rgba(9,9,11,0.08) 100%), linear-gradient(180deg, rgba(9,9,11,0.28) 0%, rgba(9,9,11,0) 20%, rgba(9,9,11,0) 76%, rgba(9,9,11,0.78) 100%)'
                  : 'linear-gradient(90deg, rgba(250,250,250,0.97) 0%, rgba(250,250,250,0.91) 38%, rgba(250,250,250,0.34) 64%, rgba(250,250,250,0.04) 100%), linear-gradient(180deg, rgba(250,250,250,0.42) 0%, rgba(250,250,250,0) 18%, rgba(250,250,250,0) 76%, rgba(250,250,250,0.82) 100%)',
            }}
          />
        </div>
      )}

      {/* Precision architectural grid */}
      <div
        className={`absolute inset-0 theme-architectural-grid transition-opacity duration-500 ${
          config.characterImage
            ? 'opacity-35 dark:opacity-30'
            : 'opacity-75 dark:opacity-65'
        }`}
      />

      {/* GPU-composited atmospheric light curtains */}
      <div
        className={`absolute -top-44 right-[-10%] w-[780px] h-[640px] rounded-full blur-[96px] transition-colors duration-700 will-change-transform ${
          motionEnabled ? 'animate-theme-orb-1' : ''
        }`}
        style={{ background: orbs[0] }}
      />
      <div
        className={`absolute top-[34%] -left-44 w-[680px] h-[580px] rounded-full blur-[104px] transition-colors duration-700 will-change-transform ${
          motionEnabled ? 'animate-theme-orb-2' : ''
        }`}
        style={{ background: orbs[1] }}
      />
      <div
        className={`absolute -bottom-48 left-[32%] w-[740px] h-[560px] rounded-full blur-[110px] transition-colors duration-700 will-change-transform ${
          motionEnabled ? 'animate-theme-orb-3' : ''
        }`}
        style={{ background: orbs[2] }}
      />

      {/* Interactive pointer-following studio spotlight (Live mode only) */}
      {motionEnabled && (
        <div
          ref={spotlightRef}
          className="hidden md:block fixed top-0 left-0 w-[640px] h-[640px] rounded-full blur-[90px] opacity-65 dark:opacity-80 transition-opacity duration-500 will-change-transform"
          style={{
            background: `radial-gradient(circle, ${orbs[0]} 0%, transparent 66%)`,
          }}
        />
      )}

      {/* HiDPI effect canvas: Ocean, Saiyan Ki, Shadow Monarch, Hinokami Flame, or Constellation */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full opacity-95"
      />
    </div>
  );
};
