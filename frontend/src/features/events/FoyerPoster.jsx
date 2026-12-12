import { useEffect, useRef } from 'react';
import { sampleCanvasAmbientRgb } from '../../lib/ambientSampler.js';
import { getCategoryTheme } from './categoryTheme.js';
import { formatCategoryLabel } from './filterUtils.js';

function hashSeed(input) {
  const text = String(input || 'FOYER');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function drawPosterScene(canvas, event, theme) {
  let ctx = null;
  try {
    ctx = canvas.getContext('2d', { willReadFrequently: true });
  } catch {
    return false;
  }
  if (!ctx) return false;

  const { width, height } = canvas;
  const seed = hashSeed(event?.eventCode || event?.id || event?.name);
  const category = String(event?.category ?? 'concert').toLowerCase();
  const shiftX = ((seed % 70) - 35) * (width / 640);
  const shiftY = (((seed >> 4) % 50) - 25) * (height / 800);

  // Smoked obsidian base
  ctx.fillStyle = theme.stageBg;
  ctx.fillRect(0, 0, width, height);

  // Primary marquee tungsten/stage spotlight
  const gradA = ctx.createRadialGradient(
    width * 0.28 + shiftX,
    height * 0.26 + shiftY,
    width * 0.04,
    width * 0.35 + shiftX,
    height * 0.35,
    width * 0.85,
  );
  gradA.addColorStop(0, `${theme.stageAccent}88`);
  gradA.addColorStop(0.5, `${theme.stageAccent}22`);
  gradA.addColorStop(1, 'rgba(12, 11, 10, 0)');
  ctx.fillStyle = gradA;
  ctx.fillRect(0, 0, width, height);

  // Warm opposing counter-glow
  const gradB = ctx.createRadialGradient(
    width * 0.82 - shiftX * 0.5,
    height * 0.78 - shiftY * 0.5,
    width * 0.02,
    width * 0.78,
    height * 0.75,
    width * 0.65,
  );
  gradB.addColorStop(0, `${theme.stageSecondary}55`);
  gradB.addColorStop(1, 'rgba(12, 11, 10, 0)');
  ctx.fillStyle = gradB;
  ctx.fillRect(0, 0, width, height);

  // Fine architectural framing grid
  ctx.strokeStyle = 'rgba(243, 239, 230, 0.07)';
  ctx.lineWidth = 1;
  [0.18, 0.5, 0.82].forEach((ratio) => {
    ctx.beginPath();
    ctx.moveTo(0, height * ratio);
    ctx.lineTo(width, height * ratio);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(width * ratio, 0);
    ctx.lineTo(width * ratio, height);
    ctx.stroke();
  });

  const cx = width * 0.5 + shiftX;
  const cy = height * 0.46 + shiftY;

  if (category === 'concert') {
    [0.14, 0.24, 0.34, 0.45].forEach((rRatio, idx) => {
      ctx.beginPath();
      ctx.arc(cx, cy, width * rRatio, 0, Math.PI * 2);
      ctx.strokeStyle = idx === 0 ? `${theme.stageAccent}cc` : 'rgba(243, 239, 230, 0.20)';
      ctx.lineWidth = idx === 0 ? 2.5 : 1.25;
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.moveTo(width * 0.12, 0);
    ctx.lineTo(cx, cy);
    ctx.lineTo(width * 0.36, height);
    ctx.closePath();
    ctx.fillStyle = 'rgba(243, 239, 230, 0.06)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = theme.stageAccent;
    ctx.fill();
  } else if (category === 'conference') {
    const boxes = [
      [0.64, 0.42, 1.75, theme.stageAccent],
      [0.48, 0.3, 1.25, 'rgba(243, 239, 230, 0.35)'],
      [0.3, 0.18, 1.25, 'rgba(243, 239, 230, 0.22)'],
    ];
    boxes.forEach(([wR, hR, lw, stroke]) => {
      const bw = width * wR;
      const bh = height * hR;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lw;
      ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
    });
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
    ctx.strokeStyle = 'rgba(243, 239, 230, 0.18)';
    ctx.stroke();
  } else if (category === 'sports') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((seed % 20) - 10) * (Math.PI / 180));
    [1, 0.68].forEach((scale, idx) => {
      ctx.beginPath();
      ctx.ellipse(0, 0, width * 0.38 * scale, height * 0.2 * scale, 0, 0, Math.PI * 2);
      ctx.strokeStyle = idx === 0 ? `${theme.stageAccent}bb` : 'rgba(243, 239, 230, 0.25)';
      ctx.lineWidth = idx === 0 ? 2.5 : 1.25;
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(-width * 0.45, height * 0.18);
    ctx.lineTo(width * 0.45, -height * 0.18);
    ctx.strokeStyle = `${theme.stageSecondary}aa`;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  } else {
    // Theatre proscenium drapery + stage beam
    ctx.strokeStyle = `${theme.stageAccent}aa`;
    ctx.lineWidth = 2.5;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(cx + dir * width * 0.38, height * 0.08);
      ctx.quadraticCurveTo(
        cx + dir * width * 0.14,
        height * 0.48,
        cx + dir * width * 0.42,
        height * 0.86,
      );
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(cx, height * 0.44, width * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = `${theme.stageSecondary}33`;
    ctx.fill();
  }

  // Framing aperture ticks
  const m = 22;
  const tick = 14;
  ctx.strokeStyle = 'rgba(243, 239, 230, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(m, m + tick);
  ctx.lineTo(m, m);
  ctx.lineTo(m + tick, m);
  ctx.moveTo(width - m - tick, m);
  ctx.lineTo(width - m, m);
  ctx.lineTo(width - m, m + tick);
  ctx.moveTo(m, height - m - tick);
  ctx.lineTo(m, height - m);
  ctx.lineTo(m + tick, height - m);
  ctx.moveTo(width - m - tick, height - m);
  ctx.lineTo(width - m, height - m);
  ctx.lineTo(width - m, height - m - tick);
  ctx.stroke();

  // Bottom cinema vignette for crisp legibility
  const vig = ctx.createLinearGradient(0, height * 0.52, 0, height);
  vig.addColorStop(0, 'rgba(12, 11, 10, 0)');
  vig.addColorStop(1, 'rgba(12, 11, 10, 0.92)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, height * 0.52, width, height * 0.48);

  return true;
}

/**
 * Museum-grade `<canvas>` stage poster artwork supporting live RGB ambient sampling.
 */
export default function FoyerPoster({
  event,
  indexLabel,
  variant = 'card',
  className = '',
  showLabel = true,
  onAmbientRgb,
}) {
  const canvasRef = useRef(null);
  const category = String(event?.category ?? 'concert').toLowerCase();
  const theme = getCategoryTheme(category);
  const width = variant === 'hero' || variant === 'modal' ? 960 : 600;
  const height = variant === 'hero' || variant === 'modal' ? 540 : 800;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const painted = drawPosterScene(canvas, event, theme);
    if (painted && typeof onAmbientRgb === 'function') {
      onAmbientRgb(sampleCanvasAmbientRgb(canvas));
    }
  }, [event, onAmbientRgb, theme]);

  return (
    <div
      className={`relative overflow-hidden select-none bg-[#0C0B0A] ${className}`}
      style={{
        backgroundColor: theme.stageBg,
        backgroundImage: `radial-gradient(ellipse at 28% 25%, ${theme.stageAccent}40, transparent 62%), radial-gradient(ellipse at 82% 78%, ${theme.stageSecondary}28, transparent 58%)`,
      }}
    >
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        role="img"
        aria-label={`${formatCategoryLabel(category)} stage artwork`}
        className="h-full w-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105"
      />

      {showLabel && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-[#0C0B0A]/95 via-[#0C0B0A]/45 to-transparent p-4 sm:p-5">
          <div className="min-w-0">
            <span className="font-mono-tabular block text-[10px] font-medium uppercase tracking-[0.2em] text-[#C6C0B4]">
              {indexLabel ? `${indexLabel} · ` : ''}
              {formatCategoryLabel(event?.category)}
            </span>
            <p className="mt-0.5 truncate font-serif-editorial text-lg italic text-[#F3EFE6]">
              {theme.subtitle}
            </p>
          </div>
          {event?.eventCode && (
            <span className="font-mono-tabular shrink-0 rounded border border-[rgba(243,239,230,0.22)] bg-[#0C0B0A]/80 px-2 py-0.5 text-[11px] font-medium tracking-wider text-[#F09D2B]">
              {event.eventCode}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
