import { assetUrl } from '../../utils/asset';
import { prefersReducedMotion } from './motionTokens';

export interface HippoPlaneDrawOptions {
  /** Center X in canvas logical pixels */
  x: number;
  /** Center Y in canvas logical pixels */
  y: number;
  /** Target rendered width in logical pixels */
  width: number;
  /** Target rendered height in logical pixels */
  height: number;
  /** Elapsed time in seconds (e.g. performance.now() / 1000) */
  timeSec: number;
  /** Engine throttle multiplier: 1.0 = idle/cruise, 1.25 = route glide, 1.45 = full speed */
  throttle?: number;
  /** Deterministic phase seed so multiple instances don't blink in lockstep */
  seed?: number;
  /** Optional fallback image if rig layers are still loading */
  fallbackImage?: HTMLImageElement | null;
  /** Draw a fast pre-rendered soft ground/sky shadow under the plane (replaces CSS drop-shadow filter) */
  drawSoftShadow?: boolean;
}

interface HippoRigAssets {
  base: HTMLImageElement;
  scarfUpper: HTMLImageElement;
  scarfLower: HTMLImageElement;
  propBlades: HTMLImageElement;
  propCap: HTMLImageElement;
  fallback: HTMLImageElement;
}

// Native pixel geometry measured directly from public/assets/3d/hippo_plane.webp (783 x 757)
export const HIPPO_RIG_NATIVE_WIDTH = 783;
export const HIPPO_RIG_NATIVE_HEIGHT = 757;
export const HIPPO_RIG_ASPECT = HIPPO_RIG_NATIVE_HEIGHT / HIPPO_RIG_NATIVE_WIDTH;

const HUB_X = 618.5;
const HUB_Y = 514.0;
const PROP_TILT_RAD = (7.0 * Math.PI) / 180;
const PROP_FORESHORTEN_X = 0.695;
const PROP_SPRITE_SIZE = 420;
const PROP_DISC_INNER_R = 30;
const PROP_DISC_OUTER_R = 176;

const SCARF_LEFT_X = 52;
const SCARF_ANCHOR_X = 266;
const SCARF_TOP_Y = 192;
const SCARF_BOT_Y = 350;
// 16 slices with 2.2px overlap: visually identical to 32 slices at <=368px while halving drawImage calls!
const SCARF_SLICES = 16;
const SCARF_SPAN_X = SCARF_ANCHOR_X - SCARF_LEFT_X;
const SCARF_SLICE_W = SCARF_SPAN_X / SCARF_SLICES;
const SCARF_SRC_H = SCARF_BOT_Y - SCARF_TOP_Y;
const SCARF_DRAW_W = SCARF_SLICE_W + 2.2;

// Precomputed LUT for scarf slices (zero Math.pow per frame!)
const SCARF_X0 = new Float32Array(SCARF_SLICES);
const SCARF_U = new Float32Array(SCARF_SLICES);
const SCARF_ENV = new Float32Array(SCARF_SLICES);
for (let i = 0; i < SCARF_SLICES; i++) {
  const x0 = SCARF_LEFT_X + i * SCARF_SLICE_W;
  const xc = x0 + SCARF_SLICE_W * 0.5;
  const u = Math.max(0, Math.min(1, (SCARF_ANCHOR_X - xc) / SCARF_SPAN_X));
  SCARF_X0[i] = x0;
  SCARF_U[i] = u;
  SCARF_ENV[i] = Math.pow(u, 1.35);
}

interface EyeSpec {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotRad: number;
  skinFill: string;
}

// Exact eye ellipses & surrounding pink clay skin RGB sampled from hippo_plane
const HIPPO_EYES: readonly EyeSpec[] = [
  {
    cx: 330.25,
    cy: 155.09,
    rx: 8.61,
    ry: 10.12,
    rotRad: (-21.8 * Math.PI) / 180,
    skinFill: 'rgb(241, 172, 192)',
  },
  {
    cx: 402.57,
    cy: 137.96,
    rx: 5.85,
    ry: 9.54,
    rotRad: (-27.6 * Math.PI) / 180,
    skinFill: 'rgb(251, 200, 213)',
  },
];

// Natural irregular blink intervals (seconds) with a gentle double-blink on slot #2
const BLINK_INTERVALS = [3.4, 4.8, 2.9, 5.5, 4.1] as const;
const BLINK_CYCLE_TOTAL = BLINK_INTERVALS.reduce((acc, v) => acc + v, 0);

// Pre-rendered static offscreen sprites (zero per-frame createRadialGradient!)
let cachedPropDiscCanvas: HTMLCanvasElement | null = null;
let cachedShadowCanvas: HTMLCanvasElement | null = null;

function getPropDiscSprite(): HTMLCanvasElement | null {
  if (cachedPropDiscCanvas || typeof document === 'undefined') return cachedPropDiscCanvas;
  const size = PROP_DISC_OUTER_R * 2 + 8;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return null;
  const cx = size * 0.5;
  const grad = g.createRadialGradient(cx, cx, PROP_DISC_INNER_R, cx, cx, PROP_DISC_OUTER_R);
  grad.addColorStop(0, 'rgba(252, 245, 228, 0)');
  grad.addColorStop(0.28, 'rgba(252, 245, 228, 0.13)');
  grad.addColorStop(0.76, 'rgba(252, 245, 228, 0.21)');
  grad.addColorStop(0.92, 'rgba(252, 245, 228, 0.10)');
  grad.addColorStop(1, 'rgba(252, 245, 228, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cx, PROP_DISC_OUTER_R, 0, Math.PI * 2);
  g.fill();
  cachedPropDiscCanvas = c;
  return c;
}

function getSoftShadowSprite(): HTMLCanvasElement | null {
  if (cachedShadowCanvas || typeof document === 'undefined') return cachedShadowCanvas;
  const w = 260;
  const h = 90;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  g.save();
  g.translate(w * 0.5, h * 0.5);
  g.scale(1, h / w);
  const grad = g.createRadialGradient(0, 0, 8, 0, 0, w * 0.48);
  grad.addColorStop(0, 'rgba(0, 45, 114, 0.16)');
  grad.addColorStop(0.55, 'rgba(0, 45, 114, 0.08)');
  grad.addColorStop(1, 'rgba(0, 45, 114, 0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, w * 0.48, 0, Math.PI * 2);
  g.fill();
  g.restore();
  cachedShadowCanvas = c;
  return c;
}

let rigAssets: HippoRigAssets | null = null;
let rigReady = false;
let rigLoadingPromise: Promise<boolean> | null = null;
const readyListeners = new Set<() => void>();

function isImgLoaded(img: HTMLImageElement | null | undefined): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load hippo rig layer: ${src}`));
    img.src = src;
  });
}

function checkAllLoaded(a: HippoRigAssets | null): boolean {
  return Boolean(
    a &&
      isImgLoaded(a.base) &&
      isImgLoaded(a.scarfUpper) &&
      isImgLoaded(a.scarfLower) &&
      isImgLoaded(a.propBlades) &&
      isImgLoaded(a.propCap),
  );
}

/**
 * Subscribe to be notified once all 5 Hippo Pilot rig layers finish decoding.
 */
export function onHippoRigReady(listener: () => void): () => void {
  if (rigReady) {
    listener();
    return () => {};
  }
  readyListeners.add(listener);
  return () => {
    readyListeners.delete(listener);
  };
}

/**
 * Preload all 5 texture-preserving RGBA rig layers (singleton, safe to call repeatedly).
 */
export function preloadHippoRigAssets(): Promise<boolean> {
  if (rigReady) {
    return Promise.resolve(true);
  }
  if (rigLoadingPromise) {
    return rigLoadingPromise;
  }

  const baseSrc = assetUrl('assets/3d/hippo_rig/hippo_base.webp');
  const scarfUpperSrc = assetUrl('assets/3d/hippo_rig/hippo_scarf_upper.webp');
  const scarfLowerSrc = assetUrl('assets/3d/hippo_rig/hippo_scarf_lower.webp');
  const propBladesSrc = assetUrl('assets/3d/hippo_rig/hippo_prop_blades.webp');
  const propCapSrc = assetUrl('assets/3d/hippo_rig/hippo_prop_cap.webp');
  const fallbackSrc = assetUrl('assets/3d/hippo_plane.webp');

  rigLoadingPromise = Promise.all([
    loadImg(baseSrc),
    loadImg(scarfUpperSrc),
    loadImg(scarfLowerSrc),
    loadImg(propBladesSrc),
    loadImg(propCapSrc),
    loadImg(fallbackSrc).catch(() => null),
  ])
    .then(([base, scarfUpper, scarfLower, propBlades, propCap, fallback]) => {
      rigAssets = {
        base,
        scarfUpper,
        scarfLower,
        propBlades,
        propCap,
        fallback: fallback ?? base,
      };
      rigReady = checkAllLoaded(rigAssets);
      if (rigReady) {
        readyListeners.forEach((fn) => fn());
        readyListeners.clear();
      }
      return rigReady;
    })
    .catch(() => {
      rigLoadingPromise = null;
      return false;
    });

  return rigLoadingPromise;
}

export function isHippoRigReady(): boolean {
  return rigReady && checkAllLoaded(rigAssets);
}

function evalSingleBlink(localT: number): number {
  if (localT < 0 || localT > 0.22) return 0;
  if (localT < 0.07) {
    const u = localT / 0.07;
    return u * u * (3 - 2 * u);
  }
  if (localT < 0.11) {
    return 1;
  }
  const u = (localT - 0.11) / 0.11;
  return 1 - u * u * (3 - 2 * u);
}

function getBlinkAmount(timeSec: number, seed: number): number {
  const shifted = (timeSec + seed * 2.37) % BLINK_CYCLE_TOTAL;
  const t = shifted < 0 ? shifted + BLINK_CYCLE_TOTAL : shifted;

  let cursor = 0;
  for (let i = 0; i < BLINK_INTERVALS.length; i++) {
    const next = cursor + BLINK_INTERVALS[i];
    if (t < next) {
      const sinceStart = t - cursor;
      let b = evalSingleBlink(sinceStart - 1.15);
      if (i === 2) {
        b = Math.max(b, evalSingleBlink(sinceStart - 1.49));
      }
      return b;
    }
    cursor = next;
  }
  return 0;
}

function drawWavingScarfTail(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  timeSec: number,
  throttle: number,
  phase: number,
  freqMul: number,
  ampY: number,
  ampX: number,
): void {
  const waveSpeed = (6.4 + Math.max(0, throttle - 1) * 3.4) * freqMul;
  const ampScale = 1.0 + Math.max(0, throttle - 1) * 0.35;
  const tY = -timeSec * waveSpeed + phase;
  const tX = -timeSec * waveSpeed * 0.85 + phase;
  const scaleY = ampY * ampScale;
  const scaleX = -ampX * ampScale;

  for (let i = 0; i < SCARF_SLICES; i++) {
    const x0 = SCARF_X0[i];
    const u = SCARF_U[i];
    const env = SCARF_ENV[i];

    const dy = env * scaleY * Math.sin(u * 5.2 + tY);
    const dx = env * scaleX * Math.cos(u * 3.8 + tX);

    ctx.drawImage(
      img,
      x0,
      SCARF_TOP_Y,
      SCARF_DRAW_W,
      SCARF_SRC_H,
      x0 + dx,
      SCARF_TOP_Y + dy,
      SCARF_DRAW_W,
      SCARF_SRC_H,
    );
  }

  // Static anchor tab tucked cleanly behind the neck knot
  ctx.drawImage(img, SCARF_ANCHOR_X - 2, SCARF_TOP_Y, 12, SCARF_SRC_H, SCARF_ANCHOR_X - 2, SCARF_TOP_Y, 12, SCARF_SRC_H);
}

function drawBlinkingEyelids(ctx: CanvasRenderingContext2D, blinkAmount: number): void {
  if (blinkAmount <= 0.01) return;

  for (let i = 0; i < HIPPO_EYES.length; i++) {
    const eye = HIPPO_EYES[i];
    ctx.save();
    ctx.translate(eye.cx, eye.cy);
    ctx.rotate(eye.rotRad);

    const clipRx = eye.rx * 1.18;
    const clipRy = eye.ry * 1.16;

    ctx.beginPath();
    ctx.ellipse(0, 0, clipRx, clipRy, 0, 0, Math.PI * 2);
    ctx.clip();

    const lidTopY = -clipRy - 2;
    const lidBottomY = -clipRy + blinkAmount * (clipRy * 2.28);

    ctx.fillStyle = eye.skinFill;
    ctx.fillRect(-clipRx - 2, lidTopY, (clipRx + 2) * 2, Math.max(0, lidBottomY - lidTopY));

    const creaseY = Math.min(clipRy * 0.52, lidBottomY - 0.6);
    if (blinkAmount > 0.28) {
      const creaseAlpha = Math.min(1, (blinkAmount - 0.28) / 0.55);
      ctx.beginPath();
      ctx.moveTo(-clipRx * 0.88, creaseY - 1.4);
      ctx.quadraticCurveTo(0, creaseY + 2.6 * blinkAmount, clipRx * 0.88, creaseY - 1.2);
      ctx.strokeStyle = `rgba(158, 72, 108, ${(0.74 * creaseAlpha).toFixed(2)})`;
      ctx.lineWidth = 1.9;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.restore();
  }
}

function drawSpinningPropeller(
  ctx: CanvasRenderingContext2D,
  bladesImg: HTMLImageElement,
  capImg: HTMLImageElement,
  timeSec: number,
  throttle: number,
  seed: number,
): void {
  const omega = 18.0 * throttle;
  const spinAngle = timeSec * omega + seed * 1.9;
  const halfS = PROP_SPRITE_SIZE * 0.5;
  const baseAlpha = ctx.globalAlpha;

  ctx.save();
  ctx.translate(HUB_X, HUB_Y);
  ctx.rotate(PROP_TILT_RAD);
  ctx.scale(PROP_FORESHORTEN_X, 1);

  // 1. Pre-rendered soft warm-cream motion-blur disc (zero per-frame gradient allocation!)
  const discSprite = getPropDiscSprite();
  if (discSprite) {
    const discAlphaBoost = Math.min(1.2, 0.88 + (throttle - 1) * 0.5);
    ctx.globalAlpha = baseAlpha * Math.min(1, discAlphaBoost);
    const dHalf = discSprite.width * 0.5;
    ctx.drawImage(discSprite, -dHalf, -dHalf);
  }

  // 2. Clean warm-cream twin motion-blur arcs trailing behind the blades
  ctx.save();
  ctx.rotate(spinAngle - 0.95);
  ctx.globalAlpha = baseAlpha;
  ctx.strokeStyle = 'rgba(252, 245, 228, 0.24)';
  ctx.lineWidth = 20;
  ctx.lineCap = 'round';
  for (let k = 0; k < 2; k++) {
    const baseA = k * Math.PI;
    ctx.beginPath();
    ctx.arc(0, 0, PROP_DISC_OUTER_R * 0.84, baseA - 0.48, baseA + 0.04);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Two clean motion-trailed passes of the cleaned warm-cream propeller blades
  const trailSpread = 0.2 * Math.min(1.3, 0.88 + throttle * 0.14);

  ctx.save();
  ctx.rotate(spinAngle - trailSpread);
  ctx.globalAlpha = baseAlpha * 0.26;
  ctx.drawImage(bladesImg, -halfS, -halfS, PROP_SPRITE_SIZE, PROP_SPRITE_SIZE);
  ctx.restore();

  ctx.save();
  ctx.rotate(spinAngle);
  ctx.globalAlpha = baseAlpha * 0.96;
  ctx.drawImage(bladesImg, -halfS, -halfS, PROP_SPRITE_SIZE, PROP_SPRITE_SIZE);
  ctx.restore();

  ctx.restore();

  // 4. Crisp stationary egg-shaped cream spinner cap on top of the spinning hub
  ctx.globalAlpha = baseAlpha;
  ctx.drawImage(capImg, 0, 0, HIPPO_RIG_NATIVE_WIDTH, HIPPO_RIG_NATIVE_HEIGHT);
}

/**
 * Draw the live animated Hippo Pilot centered at (x, y) with size (width, height).
 */
export function drawAnimatedHippoPlane(
  ctx: CanvasRenderingContext2D,
  opts: HippoPlaneDrawOptions,
): void {
  const {
    x,
    y,
    width,
    height,
    timeSec,
    throttle = 1.0,
    seed = 0,
    fallbackImage = null,
    drawSoftShadow = false,
  } = opts;

  const assets = rigAssets;
  if (prefersReducedMotion() || !isHippoRigReady() || !assets) {
    const img = isImgLoaded(fallbackImage)
      ? fallbackImage
      : isImgLoaded(assets?.fallback)
        ? assets.fallback
        : null;
    if (img) {
      ctx.drawImage(img, x - width * 0.5, y - height * 0.5, width, height);
    }
    return;
  }

  ctx.save();

  // Optional fast pre-rendered soft shadow ellipse under the plane (zero CSS drop-shadow filter cost!)
  if (drawSoftShadow) {
    const shadow = getSoftShadowSprite();
    if (shadow) {
      const sw = width * 0.72;
      const sh = height * 0.18;
      ctx.drawImage(shadow, x - sw * 0.46, y + height * 0.37, sw, sh);
    }
  }

  ctx.translate(x - width * 0.5, y - height * 0.5);
  ctx.scale(width / HIPPO_RIG_NATIVE_WIDTH, height / HIPPO_RIG_NATIVE_HEIGHT);

  // 1. Animated fluttering yellow scarf tails
  drawWavingScarfTail(ctx, assets.scarfUpper, timeSec, throttle, seed * 1.7, 1.0, 12.5, 3.5);
  drawWavingScarfTail(ctx, assets.scarfLower, timeSec, throttle, 1.35 + seed * 1.7, 1.14, 14.5, 4.0);

  // 2. Canonical base Hippo + Plane
  ctx.drawImage(assets.base, 0, 0, HIPPO_RIG_NATIVE_WIDTH, HIPPO_RIG_NATIVE_HEIGHT);

  // 3. Natural periodic blinking eyelids
  const blink = getBlinkAmount(timeSec, seed);
  if (blink > 0.01) {
    drawBlinkingEyelids(ctx, blink);
  }

  // 4. Clean 3/4 oblique spinning propeller + stationary spinner cap on top
  drawSpinningPropeller(ctx, assets.propBlades, assets.propCap, timeSec, throttle, seed);

  ctx.restore();
}
