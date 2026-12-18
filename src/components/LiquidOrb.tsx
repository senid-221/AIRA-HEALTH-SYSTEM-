import React, { useEffect, useRef } from 'react';
import { cn } from '@/src/lib/utils';

interface LiquidOrbProps {
  size?: number;
  listening?: boolean;
  analyzing?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Animated iridescent liquid orb inspired by liquid_orb.dart and Screen 3 PNG.
 */
export function LiquidOrb({
  size = 208,
  listening = false,
  analyzing = false,
  onClick,
  ariaLabel = 'Iridescent voice orb',
  className,
}: LiquidOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const elapsed = (now - start) / 1000;
      const speed = analyzing ? 2.1 : listening ? 1.5 : 0.75;
      const t = elapsed * speed;
      const cx = size / 2;
      const cy = size / 2;
      const r = size * 0.43;

      ctx.clearRect(0, 0, size, size);

      // Soft ambient outer halo
      const halo = ctx.createRadialGradient(cx, cy, r * 0.72, cx, cy, size * 0.5);
      halo.addColorStop(
        0,
        listening ? 'rgba(155, 118, 255, 0.42)' : 'rgba(182, 148, 255, 0.28)',
      );
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.5, 0, Math.PI * 2);
      ctx.fill();

      // Clip sphere
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.clip();

      // Cool pearlescent lavender-blue base
      const base = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      base.addColorStop(0, '#E9EEFF');
      base.addColorStop(0.5, '#D4C8FF');
      base.addColorStop(1, '#E7B6F7');
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, size, size);

      // Rich swirling pastel-vivid iridescent fluid lobes (source-over for true color saturation)
      const blobs = [
        {
          inner: 'rgba(104, 198, 255, 0.86)',
          outer: 'rgba(104, 198, 255, 0)',
          x: cx - r * 0.18 + Math.cos(t * 0.85) * r * 0.34,
          y: cy - r * 0.22 + Math.sin(t * 1.05) * r * 0.28,
          rad: r * 0.78,
        },
        {
          inner: 'rgba(244, 128, 240, 0.88)',
          outer: 'rgba(244, 128, 240, 0)',
          x: cx + r * 0.2 + Math.sin(t * 1.1 + 1.4) * r * 0.36,
          y: cy + r * 0.18 + Math.cos(t * 0.9 + 0.8) * r * 0.32,
          rad: r * 0.82,
        },
        {
          inner: 'rgba(138, 114, 252, 0.82)',
          outer: 'rgba(138, 114, 252, 0)',
          x: cx + Math.cos(t * 0.7 + 3.1) * r * 0.4,
          y: cy + Math.sin(t * 1.25 + 2.4) * r * 0.38,
          rad: r * 0.72,
        },
        {
          inner: 'rgba(255, 255, 255, 0.92)',
          outer: 'rgba(255, 255, 255, 0)',
          x: cx - r * 0.24 + Math.sin(t * 0.65) * r * 0.18,
          y: cy - r * 0.28 + Math.cos(t * 0.75) * r * 0.18,
          rad: r * 0.56,
        },
      ];

      for (const blob of blobs) {
        const g = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.rad);
        g.addColorStop(0, blob.inner);
        g.addColorStop(0.55, blob.inner.replace(/[\d.]+\)$/, '0.38)'));
        g.addColorStop(1, blob.outer);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(blob.x, blob.y, blob.rad, 0, Math.PI * 2);
        ctx.fill();
      }

      // Curved luminous ribbon sheen inside orb
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * 0.45);
      const ribbon = ctx.createLinearGradient(-r, -r * 0.3, r, r * 0.3);
      ribbon.addColorStop(0, 'rgba(255, 255, 255, 0)');
      ribbon.addColorStop(0.5, 'rgba(255, 255, 255, 0.55)');
      ribbon.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = ribbon;
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.14, r * 0.92, r * 0.36, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Inner spherical depth + specular rim highlight
      const innerShadow = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, r);
      innerShadow.addColorStop(0, 'rgba(255, 255, 255, 0)');
      innerShadow.addColorStop(0.84, 'rgba(134, 108, 232, 0.14)');
      innerShadow.addColorStop(1, 'rgba(255, 255, 255, 0.65)');
      ctx.fillStyle = innerShadow;
      ctx.fillRect(0, 0, size, size);

      const rim = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      rim.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      rim.addColorStop(0.45, 'rgba(255, 255, 255, 0.25)');
      rim.addColorStop(1, 'rgba(140, 118, 244, 0.35)');
      ctx.strokeStyle = rim;
      ctx.lineWidth = Math.max(1.5, size * 0.016);
      ctx.beginPath();
      ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [size, listening, analyzing]);

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        className={cn(
          'relative inline-flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C6CF6] transition-transform active:scale-95 cursor-pointer',
          className,
        )}
      >
        <canvas
          ref={canvasRef}
          style={{ width: size, height: size }}
          data-testid="liquid-orb-canvas"
          className="block rounded-full"
        />
      </button>
    );
  }

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)}>
      <canvas
        ref={canvasRef}
        style={{ width: size, height: size }}
        data-testid="liquid-orb-canvas"
        className="block rounded-full"
      />
    </div>
  );
}
