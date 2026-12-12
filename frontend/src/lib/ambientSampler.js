const DEFAULT_AMBIENT_RGB = '240, 157, 43';

/**
 * Sample dominant warm/accent pixel energy from an HTML canvas or image element
 * to drive live ambient stage lighting via `--stage-ambient-rgb`.
 * Gracefully falls back to Burnished Tungsten (`240, 157, 43`) in CORS/jsdom contexts.
 */
export function sampleCanvasAmbientRgb(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    return DEFAULT_AMBIENT_RGB;
  }

  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx || canvas.width === 0 || canvas.height === 0) {
      return DEFAULT_AMBIENT_RGB;
    }

    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let rTotal = 0;
    let gTotal = 0;
    let bTotal = 0;
    let weightTotal = 0;

    // Sample every 12th pixel for lightweight 60fps performance
    for (let i = 0; i < data.length; i += 48) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const max = Math.max(r, g, b);
      const min = Math.min(r, g, b);
      const luminance = (r + g + b) / 3;
      const saturation = max === 0 ? 0 : (max - min) / max;

      if (luminance > 40) {
        const weight = 0.35 + saturation * 1.8;
        rTotal += r * weight;
        gTotal += g * weight;
        bTotal += b * weight;
        weightTotal += weight;
      }
    }

    if (weightTotal <= 0) {
      return DEFAULT_AMBIENT_RGB;
    }

    const rAvg = Math.min(255, Math.max(90, Math.round(rTotal / weightTotal)));
    const gAvg = Math.min(255, Math.max(70, Math.round(gTotal / weightTotal)));
    const bAvg = Math.min(255, Math.max(35, Math.round(bTotal / weightTotal)));
    return `${rAvg}, ${gAvg}, ${bAvg}`;
  } catch {
    return DEFAULT_AMBIENT_RGB;
  }
}

export function applyStageAmbientRgb(rgbString = DEFAULT_AMBIENT_RGB) {
  if (typeof document === 'undefined') return;
  document.documentElement.style.setProperty(
    '--stage-ambient-rgb',
    rgbString || DEFAULT_AMBIENT_RGB,
  );
}
