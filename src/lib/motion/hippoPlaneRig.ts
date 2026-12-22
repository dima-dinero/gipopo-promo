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
}

interface HippoRigAssets {
  base: HTMLImageElement;
  scarfUpper: HTMLImageElement;
  scarfLower: HTMLImageElement;
  propBlades: HTMLImageElement;
  propCap: HTMLImageElement;
  fallback: HTMLImageElement;
}

// Native pixel geometry measured directly from public/assets/3d/hippo_plane.png (783 x 757)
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
const SCARF_SLICES = 32;

interface EyeSpec {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rotRad: number;
  skinTop: string;
  skinBottom: string;
}

// Exact eye ellipses & surrounding pink clay skin RGB sampled from hippo_plane.png
const HIPPO_EYES: readonly EyeSpec[] = [
  {
    cx: 330.25,
    cy: 155.09,
    rx: 8.61,
    ry: 10.12,
    rotRad: (-21.8 * Math.PI) / 180,
    skinTop: 'rgb(240, 171, 192)',
    skinBottom: 'rgb(242, 172, 192)',
  },
  {
    cx: 402.57,
    cy: 137.96,
    rx: 5.85,
    ry: 9.54,
    rotRad: (-27.6 * Math.PI) / 180,
    skinTop: 'rgb(254, 211, 221)',
    skinBottom: 'rgb(249, 190, 206)',
  },
];

// Natural irregular blink intervals (seconds) with a gentle double-blink on slot #2
const BLINK_INTERVALS = [3.4, 4.8, 2.9, 5.5, 4.1] as const;
const BLINK_CYCLE_TOTAL = BLINK_INTERVALS.reduce((acc, v) => acc + v, 0);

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

  const baseSrc = assetUrl('assets/3d/hippo_rig/hippo_base.png');
  const scarfUpperSrc = assetUrl('assets/3d/hippo_rig/hippo_scarf_upper.png');
  const scarfLowerSrc = assetUrl('assets/3d/hippo_rig/hippo_scarf_lower.png');
  const propBladesSrc = assetUrl('assets/3d/hippo_rig/hippo_prop_blades.png');
  const propCapSrc = assetUrl('assets/3d/hippo_rig/hippo_prop_cap.png');
  const fallbackSrc = assetUrl('assets/3d/hippo_plane.png');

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
  // 0.00 -> 0.07s close, 0.07 -> 0.11s hold, 0.11 -> 0.22s smooth open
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
      // Occasional cute natural double-blink on slot #2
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
  const spanX = SCARF_ANCHOR_X - SCARF_LEFT_X;
  const sliceW = spanX / SCARF_SLICES;
  const srcH = SCARF_BOT_Y - SCARF_TOP_Y;
  const waveSpeed = (6.2 + Math.max(0, throttle - 1) * 3.4) * freqMul;
  const ampScale = 0.92 + Math.max(0, throttle - 1) * 0.35;

  // Draw from tip toward anchor so each strip overlaps cleanly toward the knot with zero gaps
  for (let i = 0; i < SCARF_SLICES; i++) {
    const x0 = SCARF_LEFT_X + i * sliceW;
    const x1 = x0 + sliceW;
    const xc = (x0 + x1) * 0.5;
    const u = Math.max(0, Math.min(1, (SCARF_ANCHOR_X - xc) / spanX));
    const env = Math.pow(u, 1.35);

    const dy = env * ampY * ampScale * Math.sin(u * 5.2 - timeSec * waveSpeed + phase);
    const dx = -env * ampX * ampScale * Math.cos(u * 3.8 - timeSec * waveSpeed * 0.85 + phase);

    // 1.6px overlap eliminates subpixel hairline seams at any DPR or scaling
    const sw = sliceW + 1.6;
    ctx.drawImage(
      img,
      x0,
      SCARF_TOP_Y,
      sw,
      srcH,
      x0 + dx,
      SCARF_TOP_Y + dy,
      sw,
      srcH,
    );
  }

  // Static anchor tab tucked cleanly behind the neck knot (x = 264..274)
  ctx.drawImage(img, SCARF_ANCHOR_X - 2, SCARF_TOP_Y, 12, srcH, SCARF_ANCHOR_X - 2, SCARF_TOP_Y, 12, srcH);
}

function drawBlinkingEyelids(ctx: CanvasRenderingContext2D, blinkAmount: number): void {
  if (blinkAmount <= 0.01) return;

  for (const eye of HIPPO_EYES) {
    ctx.save();
    ctx.translate(eye.cx, eye.cy);
    ctx.rotate(eye.rotRad);

    const clipRx = eye.rx * 1.18;
    const clipRy = eye.ry * 1.16;

    // Clip strictly to the eye socket opening so surrounding eyebrow & cheek stay 100% untouched
    ctx.beginPath();
    ctx.ellipse(0, 0, clipRx, clipRy, 0, 0, Math.PI * 2);
    ctx.clip();

    // Upper eyelid sweeps smoothly downward from top of socket
    const lidTopY = -clipRy - 2;
    const lidBottomY = -clipRy + blinkAmount * (clipRy * 2.28);

    const grad = ctx.createLinearGradient(0, -clipRy, 0, clipRy);
    grad.addColorStop(0, eye.skinTop);
    grad.addColorStop(1, eye.skinBottom);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.rect(-clipRx - 2, lidTopY, (clipRx + 2) * 2, Math.max(0, lidBottomY - lidTopY));
    ctx.fill();

    // Subtle soft rose-clay shading band along the descending lid rim
    const creaseY = Math.min(clipRy * 0.52, lidBottomY - 0.6);
    if (blinkAmount > 0.28) {
      const creaseAlpha = Math.min(1, (blinkAmount - 0.28) / 0.55);
      ctx.beginPath();
      ctx.moveTo(-clipRx * 0.88, creaseY - 1.4);
      ctx.quadraticCurveTo(0, creaseY + 2.6 * blinkAmount, clipRx * 0.88, creaseY - 1.2);
      ctx.strokeStyle = `rgba(158, 72, 108, ${(0.74 * creaseAlpha).toFixed(3)})`;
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

  ctx.save();
  ctx.translate(HUB_X, HUB_Y);
  ctx.rotate(PROP_TILT_RAD);
  ctx.scale(PROP_FORESHORTEN_X, 1);

  // 1. Soft translucent warm-cream motion-blur disc inside the 3/4 oblique plane
  const discAlphaBoost = Math.min(1.25, 0.92 + (throttle - 1) * 0.55);
  const discGrad = ctx.createRadialGradient(0, 0, PROP_DISC_INNER_R, 0, 0, PROP_DISC_OUTER_R);
  discGrad.addColorStop(0, 'rgba(247, 236, 212, 0)');
  discGrad.addColorStop(0.26, `rgba(247, 236, 212, ${(0.12 * discAlphaBoost).toFixed(3)})`);
  discGrad.addColorStop(0.76, `rgba(247, 236, 212, ${(0.19 * discAlphaBoost).toFixed(3)})`);
  discGrad.addColorStop(0.92, `rgba(247, 236, 212, ${(0.11 * discAlphaBoost).toFixed(3)})`);
  discGrad.addColorStop(1, 'rgba(247, 236, 212, 0)');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(0, 0, PROP_DISC_OUTER_R, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rotating twin motion-blur arcs trailing behind the blades
  ctx.save();
  ctx.rotate(spinAngle - 1.1);
  for (let k = 0; k < 2; k++) {
    const baseA = k * Math.PI;
    ctx.beginPath();
    ctx.arc(0, 0, PROP_DISC_OUTER_R * 0.88, baseA - 0.52, baseA + 0.05);
    ctx.strokeStyle = `rgba(249, 241, 222, ${(0.22 * discAlphaBoost).toFixed(3)})`;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke();
  }
  ctx.restore();

  // 2. Three motion-trailed draws of the real extracted cream propeller blades
  const trailSpread = 0.22 * Math.min(1.35, 0.88 + throttle * 0.14);
  const trails: readonly [number, number][] = [
    [spinAngle - trailSpread * 2, 0.14],
    [spinAngle - trailSpread, 0.34],
    [spinAngle, 0.94],
  ];

  const baseAlpha = ctx.globalAlpha;
  for (const [ang, a] of trails) {
    ctx.save();
    ctx.rotate(ang);
    ctx.globalAlpha = baseAlpha * a;
    ctx.drawImage(bladesImg, -halfS, -halfS, PROP_SPRITE_SIZE, PROP_SPRITE_SIZE);
    ctx.restore();
  }

  ctx.restore();

  // 3. Crisp stationary egg-shaped cream spinner cap on top of the spinning hub
  ctx.drawImage(capImg, 0, 0, HIPPO_RIG_NATIVE_WIDTH, HIPPO_RIG_NATIVE_HEIGHT);
}

/**
 * Draw the live animated Hippo Pilot centered at (x, y) with size (width, height).
 * Automatically falls back to the static canonical hippo_plane.png when rig layers are loading
 * or when prefers-reduced-motion is active.
 */
export function drawAnimatedHippoPlane(
  ctx: CanvasRenderingContext2D,
  opts: HippoPlaneDrawOptions,
): void {
  const { x, y, width, height, timeSec, throttle = 1.0, seed = 0, fallbackImage = null } = opts;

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

  const savedShadowColor = ctx.shadowColor;
  const savedShadowBlur = ctx.shadowBlur;
  const savedShadowOffsetX = ctx.shadowOffsetX;
  const savedShadowOffsetY = ctx.shadowOffsetY;

  ctx.save();
  ctx.translate(x - width * 0.5, y - height * 0.5);
  ctx.scale(width / HIPPO_RIG_NATIVE_WIDTH, height / HIPPO_RIG_NATIVE_HEIGHT);

  // Clear caller shadow during sliced/layered passes so slices & blades never cast muddy internal shadows
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  // 1. Animated fluttering yellow scarf tails (upper & lower with independent wind phases)
  drawWavingScarfTail(ctx, assets.scarfUpper, timeSec, throttle, seed * 1.7, 1.0, 11.5, 3.2);
  drawWavingScarfTail(ctx, assets.scarfLower, timeSec, throttle, 1.35 + seed * 1.7, 1.14, 13.5, 3.8);

  // 2. Untouched canonical base Hippo + Plane (carries outer drop shadow if caller configured one)
  ctx.shadowColor = savedShadowColor;
  ctx.shadowBlur = savedShadowBlur;
  ctx.shadowOffsetX = savedShadowOffsetX;
  ctx.shadowOffsetY = savedShadowOffsetY;
  ctx.drawImage(assets.base, 0, 0, HIPPO_RIG_NATIVE_WIDTH, HIPPO_RIG_NATIVE_HEIGHT);

  // Clear shadow again for face eyelids, propeller blur/trails, and spinner cap
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 0;

  // 3. Natural periodic blinking eyelids (draws nothing when eyes are open)
  const blink = getBlinkAmount(timeSec, seed);
  if (blink > 0.01) {
    drawBlinkingEyelids(ctx, blink);
  }

  // 4. Realistic 3/4 oblique spinning propeller + stationary spinner cap on top
  drawSpinningPropeller(ctx, assets.propBlades, assets.propCap, timeSec, throttle, seed);

  ctx.restore();
}
