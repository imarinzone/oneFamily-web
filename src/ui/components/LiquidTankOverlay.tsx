import { useEffect, useRef } from "react";
import { cn } from "@/ui/cn";

interface LiquidTankOverlayProps {
  /** 0..1 utilisation of the card's budget/limit. */
  fillFraction: number;
  isOverLimit?: boolean;
  isNearAlert?: boolean;
  className?: string;
}

function withAlpha(color: string, alpha: number): string {
  const hex = color.trim();
  const long = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (long) {
    return `rgba(${Number.parseInt(long[1], 16)}, ${Number.parseInt(long[2], 16)}, ${Number.parseInt(long[3], 16)}, ${alpha})`;
  }
  const short = hex.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/i);
  if (short) {
    return `rgba(${Number.parseInt(short[1] + short[1], 16)}, ${Number.parseInt(short[2] + short[2], 16)}, ${Number.parseInt(short[3] + short[3], 16)}, ${alpha})`;
  }
  return hex;
}

function readVar(style: CSSStyleDeclaration, name: string, fallback: string): string {
  const value = style.getPropertyValue(name).trim();
  return value || fallback;
}

/**
 * Animated theme-adaptive liquid tank background for budget/limit cards.
 *
 * Port of Android's `LiquidTankCardOverlay`: the fill rises horizontally with
 * spend utilisation and two overlapping sinusoidal shorelines flow forever.
 */
export function LiquidTankOverlay({
  fillFraction,
  isOverLimit = false,
  isNearAlert = false,
  className,
}: LiquidTankOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const levelRef = useRef(0.06);

  const clampedFill = Math.min(Math.max(fillFraction, 0), 1);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const targetLevel = isOverLimit
      ? 0.97
      : clampedFill <= 0.005
        ? 0.06
        : Math.min(Math.max(0.08 + clampedFill * 0.87, 0.08), 0.95);

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf = 0;
    let lastTime = performance.now();
    const startTime = performance.now();
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(rect.width, 0);
      height = Math.max(rect.height, 0);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const observer =
      typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);

    const draw = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      if (width <= 1 || height <= 1) {
        raf = requestAnimationFrame(draw);
        return;
      }

      // Spring-like approach towards the target level.
      const level = levelRef.current;
      levelRef.current = level + (targetLevel - level) * Math.min(dt * 7, 1);

      const elapsed = (now - startTime) / 1000;
      const frontPhase = reducedMotion ? 0 : ((elapsed / 3) % 1) * Math.PI * 2;
      const backPhase = reducedMotion ? 1.9 : ((elapsed / 4.6) % 1) * Math.PI * 2;

      const style = getComputedStyle(canvas);
      const primary = readVar(style, "--primary", "#65a30d");
      const secondary = readVar(style, "--secondary", "#d97706");
      const error = readVar(style, "--error", "#ba1a1a");
      const tertiary = readVar(style, "--tertiary", "#7c3aed");
      const isDark = style.colorScheme.includes("dark");

      const primaryHue = isOverLimit ? error : isNearAlert ? tertiary : primary;
      const secondaryHue = isOverLimit ? error : isNearAlert ? primary : secondary;
      const crestHue = isOverLimit ? error : isNearAlert ? tertiary : primary;

      const backLeft = withAlpha(secondaryHue, isDark ? 0.24 : 0.18);
      const backRight = withAlpha(primaryHue, isDark ? 0.28 : 0.22);
      const frontLeft = withAlpha(primaryHue, isDark ? 0.42 : 0.34);
      const frontMid = withAlpha(primaryHue, isDark ? 0.34 : 0.28);
      const frontRight = withAlpha(secondaryHue, isDark ? 0.26 : 0.2);
      const meniscus = withAlpha(crestHue, isDark ? 0.72 : 0.66);

      context.clearRect(0, 0, width, height);
      const fillX = width * levelRef.current;
      const backAmplitude = Math.min(12, width * 0.055) || 3;
      const frontAmplitude = Math.min(9, width * 0.042) || 2.5;
      const steps = 36;
      const dy = height / steps;

      // 1. Back flowing wave.
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(
        fillX + backAmplitude * 0.38 + Math.sin(-backPhase) * backAmplitude,
        0,
      );
      for (let i = 1; i <= steps; i += 1) {
        const y = i * dy;
        const norm = i / steps;
        const x =
          fillX +
          backAmplitude * 0.38 +
          Math.sin(norm * 2.2 * Math.PI - backPhase) * backAmplitude;
        context.lineTo(x, y);
      }
      context.lineTo(0, height);
      context.closePath();
      const backGradient = context.createLinearGradient(0, 0, Math.max(fillX + backAmplitude * 1.5, 1), 0);
      backGradient.addColorStop(0, backLeft);
      backGradient.addColorStop(1, backRight);
      context.fillStyle = backGradient;
      context.fill();

      // 2. Front flowing wave + meniscus crest.
      context.beginPath();
      const x0 = fillX + Math.sin(frontPhase) * frontAmplitude;
      context.moveTo(0, 0);
      context.lineTo(x0, 0);
      const crest: Array<[number, number]> = [[x0, 0]];
      for (let i = 1; i <= steps; i += 1) {
        const y = i * dy;
        const norm = i / steps;
        const x =
          fillX +
          Math.sin(norm * 2 * Math.PI + frontPhase) * frontAmplitude +
          Math.sin(norm * 4 * Math.PI - frontPhase * 1.35) * (frontAmplitude * 0.24);
        context.lineTo(x, y);
        crest.push([x, y]);
      }
      context.lineTo(0, height);
      context.closePath();
      const frontGradient = context.createLinearGradient(0, 0, Math.max(fillX + frontAmplitude * 1.4, 1), 0);
      frontGradient.addColorStop(0, frontLeft);
      frontGradient.addColorStop(0.55, frontMid);
      frontGradient.addColorStop(1, frontRight);
      context.fillStyle = frontGradient;
      context.fill();

      // 3. Meniscus highlight along the leading crest.
      context.beginPath();
      crest.forEach(([x, y], index) => {
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.strokeStyle = meniscus;
      context.lineWidth = 2;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.stroke();

      raf = requestAnimationFrame(draw);
    };

    if (reducedMotion) {
      levelRef.current = targetLevel;
      draw(performance.now());
    } else {
      raf = requestAnimationFrame(draw);
    }

    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
    };
  }, [clampedFill, isOverLimit, isNearAlert]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 size-full", className)}
    />
  );
}
