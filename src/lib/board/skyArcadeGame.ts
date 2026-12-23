import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MOTION_DUR, prefersReducedMotion } from '../motion/motionTokens';
import {
  drawAnimatedHippoPlane,
  isHippoRigReady,
  onHippoRigReady,
  preloadHippoRigAssets,
} from '../motion/hippoPlaneRig';
import { getLenis } from '../motion/smoothScroll';

gsap.registerPlugin(ScrollTrigger);

export interface ArcadeRoute {
  id: 'sochi' | 'fun' | 'toys';
  laneIndex: 0 | 1 | 2;
  gateTitle: string;
  gateSubtitle: string;
  hudLabel: string;
  bannerLabel: string;
  prizeName: string;
  landingTitle: string;
  multiplier: 1 | 2;
  theme: 'gold' | 'green' | 'sky';
}

export const SKY_ARCADE_ROUTES: ArcadeRoute[] = [
  {
    id: 'sochi',
    laneIndex: 0,
    gateTitle: 'Сочи Парк · 7 дней',
    gateSubtitle: 'Суперприз',
    hudLabel: 'Сочи Парк · 7 дней',
    bannerLabel: 'Сочи Парк · 7 дней',
    prizeName: 'Сочи Парк на 7 дней',
    landingTitle: 'Посадка! Рейс «Сочи Парк на 7 дней»',
    multiplier: 1,
    theme: 'gold',
  },
  {
    id: 'fun',
    laneIndex: 1,
    gateTitle: 'Коляски и автокресла',
    gateSubtitle: 'Рейс недели · ×2',
    hudLabel: 'Рейс недели ×2',
    bannerLabel: 'Рейс недели · ×2 мили',
    prizeName: 'Коляски и автокресла',
    landingTitle: 'Посадка! Рейс «Коляски и автокресла»',
    multiplier: 2,
    theme: 'green',
  },
  {
    id: 'toys',
    laneIndex: 2,
    gateTitle: 'Подарки в дорогу',
    gateSubtitle: 'Дорожный набор',
    hudLabel: 'Подарки в дорогу',
    bannerLabel: 'Подарки в дорогу',
    prizeName: 'Подарки в дорогу',
    landingTitle: 'Посадка! Рейс «Подарки в дорогу»',
    multiplier: 1,
    theme: 'sky',
  },
];

type GamePhase = 'ready' | 'playing' | 'paused' | 'landed';

interface AerialGate {
  route: ArcadeRoute;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  state: 'incoming' | 'chosen' | 'dismissed';
  fade: number;
  hoverBlend: number;
}

type CollectibleKind = 'pouch' | 'jar' | 'porridge' | 'meal' | 'ticket';

interface Collectible {
  id: number;
  kind: CollectibleKind;
  x: number;
  baseY: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  bobPhase: number;
  bobAmp: number;
  rotation: number;
  collected: boolean;
}

type ObstacleKind = 'storm' | 'kite';

interface SkyObstacle {
  id: number;
  kind: ObstacleKind;
  x: number;
  baseY: number;
  y: number;
  width: number;
  height: number;
  speed: number;
  bobPhase: number;
  bobAmp: number;
  warnRemaining: number;
  hit: boolean;
}

interface PuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface RingBurst {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface FloatingScore {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

interface FloatingBanner {
  text: string;
  subtext: string;
  accent: string;
  life: number;
  maxLife: number;
}

interface BgCloud {
  x: number;
  y: number;
  width: number;
  speedFactor: number;
  alpha: number;
  layer: 'far' | 'near';
  flip: boolean;
}

interface LoadedAssets {
  plane: HTMLImageElement | null;
  pouch: HTMLImageElement | null;
  jar: HTMLImageElement | null;
  porridge: HTMLImageElement | null;
  meal: HTMLImageElement | null;
  ticket: HTMLImageElement | null;
  cloud: HTMLImageElement | null;
}

const FLIGHT_DURATION_SEC = 20;
const MAX_SHIELDS = 3;
const WARNING_DURATION_SEC = 0.4;
const INVULN_DURATION_SEC = 1.1;
const SHAKE_DURATION_SEC = 0.15;
const GATE_TRAVEL_SEC = 3.45;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function loadImage(src: string | undefined, onLoad: () => void): HTMLImageElement | null {
  if (!src) return null;
  const img = new Image();
  img.decoding = 'async';
  img.addEventListener('load', onLoad);
  img.src = src;
  return img;
}

function isImageReady(img: HTMLImageElement | null): img is HTMLImageElement {
  return Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
}

function getSpriteSize(
  img: HTMLImageElement | null,
  targetWidth: number,
  fallbackAspect: number,
): { w: number; h: number } {
  if (isImageReady(img)) {
    return {
      w: targetWidth,
      h: targetWidth * (img.naturalHeight / img.naturalWidth),
    };
  }
  return { w: targetWidth, h: targetWidth * fallbackAspect };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// Pre-rendered offscreen sprite caches (ZERO per-frame shadowBlur or createRadialGradient!)
let cachedStormCloudCanvas: HTMLCanvasElement | null = null;
let cachedTicketAuraCanvas: HTMLCanvasElement | null = null;
let cachedProductAuraCanvas: HTMLCanvasElement | null = null;

function getStormCloudSprite(): HTMLCanvasElement | null {
  if (cachedStormCloudCanvas || typeof document === 'undefined') return cachedStormCloudCanvas;
  const cw = 260;
  const ch = 170;
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  const g = c.getContext('2d');
  if (!g) return null;

  g.translate(cw * 0.5, ch * 0.46);
  const rx = 92;
  const ry = 54;

  g.save();
  g.shadowColor = 'rgba(18, 36, 68, 0.24)';
  g.shadowBlur = 18;
  g.shadowOffsetY = 8;

  g.beginPath();
  g.arc(-rx * 0.52, ry * 0.08, ry * 0.52, Math.PI * 0.5, Math.PI * 1.48);
  g.arc(-rx * 0.22, -ry * 0.26, ry * 0.62, Math.PI * 1.05, Math.PI * 1.88);
  g.arc(rx * 0.22, -ry * 0.22, ry * 0.56, Math.PI * 1.15, Math.PI * 1.95);
  g.arc(rx * 0.54, ry * 0.08, ry * 0.48, Math.PI * 1.45, Math.PI * 0.5);
  g.closePath();

  const bodyGrad = g.createLinearGradient(0, -ry * 0.9, 0, ry * 0.72);
  bodyGrad.addColorStop(0, '#5376AB');
  bodyGrad.addColorStop(0.45, '#3B5B8E');
  bodyGrad.addColorStop(1, '#27406D');
  g.fillStyle = bodyGrad;
  g.fill();
  g.restore();

  g.beginPath();
  g.arc(-rx * 0.22, -ry * 0.26, ry * 0.57, Math.PI * 1.18, Math.PI * 1.78);
  g.strokeStyle = 'rgba(220, 238, 255, 0.52)';
  g.lineWidth = 3.2;
  g.lineCap = 'round';
  g.stroke();

  g.beginPath();
  g.arc(rx * 0.22, -ry * 0.22, ry * 0.51, Math.PI * 1.25, Math.PI * 1.82);
  g.strokeStyle = 'rgba(220, 238, 255, 0.42)';
  g.lineWidth = 2.6;
  g.lineCap = 'round';
  g.stroke();

  const innerShade = g.createRadialGradient(-rx * 0.08, ry * 0.22, ry * 0.1, 0, ry * 0.22, rx * 0.72);
  innerShade.addColorStop(0, 'rgba(20, 38, 72, 0.24)');
  innerShade.addColorStop(1, 'rgba(20, 38, 72, 0)');
  g.fillStyle = innerShade;
  g.beginPath();
  g.ellipse(0, ry * 0.16, rx * 0.72, ry * 0.34, 0, 0, Math.PI * 2);
  g.fill();

  g.save();
  g.translate(rx * 0.02, ry * 0.44);
  g.beginPath();
  g.moveTo(6, -12);
  g.lineTo(-9, 8);
  g.lineTo(1.5, 8);
  g.lineTo(-4.5, 27);
  g.lineTo(15, 3);
  g.lineTo(4.5, 3);
  g.closePath();
  g.shadowColor = 'rgba(255, 196, 0, 0.45)';
  g.shadowBlur = 12;
  g.fillStyle = '#FBE187';
  g.fill();
  g.lineWidth = 2.2;
  g.lineJoin = 'round';
  g.strokeStyle = '#EEA93B';
  g.stroke();
  g.restore();

  cachedStormCloudCanvas = c;
  return c;
}

function getCollectibleAuraSprite(isTicket: boolean): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (isTicket && cachedTicketAuraCanvas) return cachedTicketAuraCanvas;
  if (!isTicket && cachedProductAuraCanvas) return cachedProductAuraCanvas;

  const size = 128;
  const r = size * 0.5;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (!g) return null;

  const aura = g.createRadialGradient(r, r, 4, r, r, r);
  if (isTicket) {
    aura.addColorStop(0, 'rgba(255, 230, 0, 0.48)');
    aura.addColorStop(0.58, 'rgba(255, 184, 0, 0.18)');
    aura.addColorStop(1, 'rgba(255, 230, 0, 0)');
  } else {
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.84)');
    aura.addColorStop(0.55, 'rgba(143, 196, 82, 0.2)');
    aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
  }
  g.fillStyle = aura;
  g.beginPath();
  g.arc(r, r, r, 0, Math.PI * 2);
  g.fill();

  if (isTicket) cachedTicketAuraCanvas = c;
  else cachedProductAuraCanvas = c;
  return c;
}

function compactInPlace<T>(arr: T[], keep: (item: T) => boolean): void {
  let write = 0;
  for (let read = 0; read < arr.length; read++) {
    const item = arr[read];
    if (keep(item)) {
      arr[write++] = item;
    }
  }
  arr.length = write;
}

const KITE_BOW_COLORS = ['#FBE187', '#F59BC0', '#64A70B'] as const;
const KITE_BOW_TS = [0.34, 0.66, 0.94] as const;

function drawStormCloudSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  alpha = 1,
): void {
  const sprite = getStormCloudSprite();
  if (!sprite) return;
  const drawW = width * 1.41;
  const drawH = height * 1.57;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, cx - drawW * 0.5, cy - drawH * 0.46, drawW, drawH);
  ctx.restore();
}

function drawSkyKiteSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  timeSec: number,
  phase: number,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);

  const sway = Math.sin(timeSec * 4.2 + phase);
  const tilt = -0.18 + sway * 0.09;
  const kw = width * 0.56;
  const kh = height * 0.64;

  // 1. Waving kite tail trailing gently down-right with 3 playful ribbon bows
  ctx.save();
  ctx.rotate(tilt * 0.5);
  const tailStartX = kw * 0.16;
  const tailStartY = kh * 0.48;
  const tailEndX = kw * 0.98;
  const tailEndY = kh * 0.76 + sway * 8;
  const c1x = tailStartX + (tailEndX - tailStartX) * 0.38;
  const c1y = tailStartY + 18 - sway * 10;
  const c2x = tailStartX + (tailEndX - tailStartX) * 0.72;
  const c2y = tailStartY - 2 + sway * 12;

  ctx.beginPath();
  ctx.moveTo(tailStartX, tailStartY);
  ctx.bezierCurveTo(c1x, c1y, c2x, c2y, tailEndX, tailEndY);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(42, 59, 82, 0.45)';
  ctx.stroke();

  for (let idx = 0; idx < KITE_BOW_TS.length; idx++) {
    const t = KITE_BOW_TS[idx];
    const u = 1 - t;
    const bx =
      u * u * u * tailStartX +
      3 * u * u * t * c1x +
      3 * u * t * t * c2x +
      t * t * t * tailEndX;
    const by =
      u * u * u * tailStartY +
      3 * u * u * t * c1y +
      3 * u * t * t * c2y +
      t * t * t * tailEndY;

    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(sway * 0.28 + idx * 0.3);
    ctx.fillStyle = KITE_BOW_COLORS[idx];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-7, -4.5);
    ctx.lineTo(-7, 4.5);
    ctx.closePath();
    ctx.moveTo(0, 0);
    ctx.lineTo(7, -4.5);
    ctx.lineTo(7, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 2. Vivid 4-Quadrant Toy Kite Diamond Body (zero shadowBlur!)
  ctx.save();
  ctx.rotate(tilt);

  const topPt = { x: 0, y: -kh * 0.56 };
  const rightPt = { x: kw * 0.54, y: -kh * 0.08 };
  const botPt = { x: 0, y: kh * 0.56 };
  const leftPt = { x: -kw * 0.54, y: -kh * 0.08 };
  const centerPt = { x: 0, y: -kh * 0.08 };

  // Lightweight crisp shadow offset instead of expensive 16px shadowBlur
  ctx.beginPath();
  ctx.moveTo(topPt.x, topPt.y + 7);
  ctx.lineTo(rightPt.x, rightPt.y + 7);
  ctx.lineTo(botPt.x, botPt.y + 7);
  ctx.lineTo(leftPt.x, leftPt.y + 7);
  ctx.closePath();
  ctx.fillStyle = 'rgba(126, 92, 68, 0.12)';
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.rotate(tilt);

  const panels: Array<{ pts: [typeof topPt, typeof topPt, typeof topPt]; fill: string }> = [
    { pts: [topPt, centerPt, leftPt], fill: '#EEA93B' },
    { pts: [topPt, rightPt, centerPt], fill: '#FBE187' },
    { pts: [leftPt, centerPt, botPt], fill: '#F59BC0' },
    { pts: [centerPt, rightPt, botPt], fill: '#263B59' },
  ];

  panels.forEach(({ pts, fill }) => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  });

  ctx.beginPath();
  ctx.moveTo(topPt.x, topPt.y);
  ctx.lineTo(botPt.x, botPt.y);
  ctx.moveTo(leftPt.x, leftPt.y);
  ctx.lineTo(rightPt.x, rightPt.y);
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(topPt.x, topPt.y);
  ctx.lineTo(rightPt.x, rightPt.y);
  ctx.lineTo(botPt.x, botPt.y);
  ctx.lineTo(leftPt.x, leftPt.y);
  ctx.closePath();
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(centerPt.x, centerPt.y, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawWarningBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
  kind: ObstacleKind,
): void {
  const pulse = 0.78 + 0.22 * Math.sin(progress * Math.PI * 4);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.9 * pulse;

  const bg = kind === 'kite' ? 'rgba(235, 118, 28, 0.9)' : 'rgba(43, 70, 119, 0.88)';

  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#FBE187';
  ctx.stroke();

  if (kind === 'kite') {
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(6.5, -1);
    ctx.lineTo(0, 8);
    ctx.lineTo(-6.5, -1);
    ctx.closePath();
    ctx.fillStyle = '#FBE187';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(2, -7.5);
    ctx.lineTo(-4.5, 1);
    ctx.lineTo(0.5, 1);
    ctx.lineTo(-2, 8);
    ctx.lineTo(5.5, -0.5);
    ctx.lineTo(1, -0.5);
    ctx.closePath();
    ctx.fillStyle = '#FBE187';
    ctx.fill();
  }

  ctx.restore();
}

export function initSkyArcadeGame(rootEl: HTMLElement): () => void {
  if (rootEl.dataset.skyArcadeInitialized === '1') {
    return () => {};
  }
  rootEl.dataset.skyArcadeInitialized = '1';

  const canvas = rootEl.querySelector<HTMLCanvasElement>('[data-arcade-canvas]');
  if (!canvas) {
    return () => {};
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return () => {};
  }

  // DOM refs
  const hudEl = rootEl.querySelector<HTMLElement>('[data-arcade-hud]');
  const gatesLayerEl = rootEl.querySelector<HTMLElement>('[data-arcade-gates]');
  const gateNodeEls = Array.from(
    rootEl.querySelectorAll<HTMLElement>('[data-arcade-gate]'),
  );
  const startBtn = rootEl.querySelector<HTMLButtonElement>('[data-arcade-start]');
  const instantBtn = rootEl.querySelector<HTMLButtonElement>('[data-arcade-instant]');
  const pauseBtn = rootEl.querySelector<HTMLButtonElement>('[data-arcade-pause-btn]');
  const stopBtn = rootEl.querySelector<HTMLButtonElement>('[data-arcade-stop-btn]');
  const resumeBtn = rootEl.querySelector<HTMLButtonElement>('[data-arcade-resume]');
  const stopFromPauseBtn = rootEl.querySelector<HTMLButtonElement>(
    '[data-arcade-stop-from-pause]',
  );
  const replayBtn = rootEl.querySelector<HTMLButtonElement>('[data-arcade-replay]');

  const readyOverlay = rootEl.querySelector<HTMLElement>('[data-arcade-ready]');
  const readyInnerEl = rootEl.querySelector<HTMLElement>('.gp-game__ready-inner');
  const pauseOverlay = rootEl.querySelector<HTMLElement>('[data-arcade-pause]');
  const finishOverlay = rootEl.querySelector<HTMLElement>('[data-arcade-finish]');

  const milesHudEl = rootEl.querySelector<HTMLElement>('[data-arcade-miles]');
  const milesPillEl = rootEl.querySelector<HTMLElement>('[data-arcade-miles-pill]');
  const multiplierBadgeEl = rootEl.querySelector<HTMLElement>('[data-arcade-multiplier]');
  const routeHudEl = rootEl.querySelector<HTMLElement>('[data-arcade-route-hud]');
  const timerHudEl = rootEl.querySelector<HTMLElement>('[data-arcade-timer]');
  const progressBarEl = rootEl.querySelector<HTMLElement>('[data-arcade-progress]');
  const progressPlaneEl = rootEl.querySelector<HTMLElement>('[data-arcade-progress-plane]');
  const shieldIcons = Array.from(
    rootEl.querySelectorAll<HTMLElement>('[data-arcade-shield]'),
  );

  const pauseMetaEl = rootEl.querySelector<HTMLElement>('[data-arcade-pause-meta]');
  const finishTitleEl = rootEl.querySelector<HTMLElement>('[data-arcade-finish-title]');
  const finishMilesEl = rootEl.querySelector<HTMLElement>('[data-arcade-finish-miles]');
  const finishNoteEl = rootEl.querySelector<HTMLElement>('[data-arcade-finish-note]');

  // State
  let selectedRoute: ArcadeRoute = SKY_ARCADE_ROUTES[1];
  let routeLocked = false;
  let gatePhaseActive = false;
  let phase: GamePhase = 'ready';
  let width = rootEl.clientWidth || 1280;
  let height = rootEl.clientHeight || 720;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let rafId = 0;
  let lastTs = 0;
  let elapsedSec = 0;

  // Ready-state entrance fly-in (from off-screen left) + calm hover loop
  const READY_ARRIVAL_DUR = MOTION_DUR.hero + 0.14;
  let readyRafId = 0;
  let readyLastTs = 0;
  let readyInViewport = false;
  let readyHasEntered = prefersReducedMotion();
  let readyArrivalActive = false;
  let readyArrivalProgress = prefersReducedMotion() ? 1 : 0;
  let readyArrivalElapsed = 0;
  let readyRightClusterRevealed = prefersReducedMotion();
  let readyIdleTime = 0;
  let miles = 0;
  let spoonsCaught = 0;
  let ticketsCaught = 0;
  let shields = MAX_SHIELDS;
  let nextEntityId = 1;

  // Player state
  let playerX = clamp(width * 0.16, 86, 220);
  let playerY = height * 0.5;
  let targetY = playerY;
  let playerVy = 0;
  let playerPitch = 0;
  let playerVisualWidth = 116;
  let invulnRemaining = 0;
  let shakeRemaining = 0;
  let puffSpawnAccum = 0;

  // Input state
  let keyUpHeld = false;
  let keyDownHeld = false;
  let pointerControlActive = false;

  // Entities
  let aerialGates: AerialGate[] = [];
  let collectibles: Collectible[] = [];
  let obstacles: SkyObstacle[] = [];
  let puffs: PuffParticle[] = [];
  let sparkles: SparkleParticle[] = [];
  let rings: RingBurst[] = [];
  let floatingScores: FloatingScore[] = [];
  let activeBanner: FloatingBanner | null = null;
  let bgClouds: BgCloud[] = [];

  // Spawner timers
  let collectibleCooldown = 0.25;
  let stormCooldown = 1.15;
  let lastStormLane = -1;
  let lastObstacleKind: ObstacleKind | null = null;
  let lastCollectibleLane = -1;

  // Defer loading game collectibles/clouds until #flight-board approaches viewport (preserves Hero LCP!)
  let gameAssetsRequested = false;
  const assets: LoadedAssets = {
    plane: null,
    pouch: null,
    jar: null,
    porridge: null,
    meal: null,
    ticket: null,
    cloud: null,
  };

  const handleAssetLoaded = (): void => {
    if (width <= 0 || height <= 0) return;
    if (phase === 'ready') {
      drawReadyScene();
    } else if (phase === 'paused') {
      render();
    } else if (phase === 'landed') {
      drawLandedBackdrop();
    }
  };

  const ensureGameAssetsLoaded = (): void => {
    if (gameAssetsRequested) return;
    gameAssetsRequested = true;
    assets.plane = loadImage(rootEl.dataset.assetPlane, handleAssetLoaded);
    assets.pouch = loadImage(rootEl.dataset.assetPouch, handleAssetLoaded);
    assets.jar = loadImage(rootEl.dataset.assetJar, handleAssetLoaded);
    assets.porridge = loadImage(rootEl.dataset.assetPorridge, handleAssetLoaded);
    assets.meal = loadImage(rootEl.dataset.assetMeal, handleAssetLoaded);
    assets.ticket = loadImage(rootEl.dataset.assetTicket, handleAssetLoaded);
    assets.cloud = loadImage(rootEl.dataset.assetCloud, handleAssetLoaded);
    if (!prefersReducedMotion()) {
      void preloadHippoRigAssets();
    }
  };

  // Pre-indexed DOM gates by laneIndex (eliminates new Map() allocation per frame!)
  const gateNodesByLane: Array<HTMLElement | null> = [null, null, null];
  gateNodeEls.forEach((el) => {
    const laneIdx = Number(el.dataset.arcadeGate);
    if (laneIdx >= 0 && laneIdx < 3) {
      gateNodesByLane[laneIdx] = el;
    }
  });

  // Cached ready card geometry & sunlit mist canvas (eliminates 18 DOM layout reads/frame & per-frame radial gradient!)
  let cachedReadyCardLayout = {
    left: 0,
    right: 600,
    top: 120,
    centerY: 265,
    width: 600,
    height: 290,
  };
  let cachedRootTop = 0;
  let cachedTrackWidth = 0;
  let skyMistCanvas: HTMLCanvasElement | null = null;
  let skyMistCenterYRatio = -1;
  let modalLocked = document.documentElement.classList.contains('gp-scroll-locked');

  const unsubHippoRig = onHippoRigReady(handleAssetLoaded);

  // Dirty-checked HUD state
  let hudLastMiles = -1;
  let hudLastMultVisible: boolean | null = null;
  let hudLastRouteText = '';
  let hudLastTimerSec = -1;
  let hudLastShields = -1;
  let hudLastRatio = -1;

  function refreshReadyCardLayoutCache(): void {
    if (
      readyInnerEl &&
      readyOverlay &&
      !readyOverlay.hidden &&
      readyInnerEl.offsetHeight > 40
    ) {
      const cardW = readyInnerEl.offsetWidth || Math.min(600, Math.max(280, width - 48));
      const cardH = readyInnerEl.offsetHeight;
      const left = (width - cardW) * 0.5;
      const top = readyInnerEl.offsetTop;
      const centerY = top + cardH * 0.5;
      cachedReadyCardLayout = { left, right: left + cardW, top, centerY, width: cardW, height: cardH };
      return;
    }
    const cardW = Math.min(600, Math.max(280, width - 48));
    const left = (width - cardW) * 0.5;
    const centerY = height * 0.4;
    cachedReadyCardLayout = { left, right: left + cardW, top: centerY - 145, centerY, width: cardW, height: 290 };
  }

  function getStageBounds(): { left: number; right: number; width: number } {
    const stageW = Math.min(Math.max(width - 48, 320), 1200);
    const left = (width - stageW) * 0.5;
    return { left, right: left + stageW, width: stageW };
  }

  function getReadyCardLayout() {
    return cachedReadyCardLayout;
  }

  function getReadyHippoX(): number {
    if (width >= 900) {
      const card = getReadyCardLayout();
      const stage = getStageBounds();
      const planeW = getReadyPlaneWidth();
      const gap = clamp(width * 0.018, 14, 28);
      const maxX = card.left - planeW * 0.5 - gap;
      const minX = Math.max(planeW * 0.5 + 14, stage.left + planeW * 0.45);
      const idealX = (stage.left + card.left) * 0.5 - 4;
      return clamp(idealX, Math.min(minX, maxX), maxX);
    }
    return clamp(width * 0.16, 84, 136);
  }

  function getPlayHippoX(): number {
    return clamp(width * 0.125, 92, 195);
  }

  function getPlayableVerticalBounds(): { minY: number; maxY: number } {
    // Navbar tucks away during active play so HUD sits cleanly at top: 22px, opening generous sky space
    const minY = Math.max(96, height * 0.14);
    const maxY = Math.min(height - 62, height * 0.89);
    return { minY, maxY: Math.max(minY + 220, maxY) };
  }

  function getGateLaneY(laneIndex: 0 | 1 | 2): number {
    const { minY, maxY } = getPlayableVerticalBounds();
    const laneH = (maxY - minY) / 3;
    return minY + (laneIndex + 0.5) * laneH;
  }

  function getReadyPlaneWidth(): number {
    if (width >= 900) {
      const card = getReadyCardLayout();
      const availLeft = Math.max(120, card.left - 24);
      // Enlarged ~33% vs previous 192px (up to 258px on 1440–1920px),
      // while scaling cleanly on 1077–1280px without overlapping the card
      return clamp(Math.min(width * 0.195, availLeft * 0.86), 132, 258);
    }
    return clamp(width * 0.21, 152, 186);
  }

  function getPlayPlaneWidth(): number {
    return clamp(width * 0.145, 148, 196);
  }

  function getPlaneDimensions(overrideWidth?: number): { w: number; h: number } {
    const targetW = overrideWidth ?? playerVisualWidth;
    return getSpriteSize(assets.plane, targetW, 0.94);
  }

  function buildBackgroundClouds(): void {
    bgClouds = [
      {
        x: width * 0.14,
        y: height * 0.26,
        width: 240,
        speedFactor: 0.22,
        alpha: 0.34,
        layer: 'far',
        flip: false,
      },
      {
        x: width * 0.56,
        y: height * 0.2,
        width: 280,
        speedFactor: 0.18,
        alpha: 0.3,
        layer: 'far',
        flip: true,
      },
      {
        x: width * 0.88,
        y: height * 0.34,
        width: 240,
        speedFactor: 0.24,
        alpha: 0.34,
        layer: 'far',
        flip: false,
      },
      {
        x: width * 0.28,
        y: height * 0.76,
        width: 300,
        speedFactor: 0.44,
        alpha: 0.48,
        layer: 'near',
        flip: true,
      },
      {
        x: width * 0.78,
        y: height * 0.74,
        width: 315,
        speedFactor: 0.5,
        alpha: 0.5,
        layer: 'near',
        flip: false,
      },
    ];
  }

  function resizeCanvas(): void {
    const rect = rootEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    cachedRootTop = rect.top;

    // Cap DPR at 1.5 on wide viewports (cuts GPU fill-rate ~44% on Retina 4K/2x with crisp visuals!)
    const rawDpr = window.devicePixelRatio || 1;
    const nextDpr = Math.min(rawDpr, rect.width >= 1100 ? 1.5 : 1.75);
    const nextPixelW = Math.round(rect.width * nextDpr);
    const nextPixelH = Math.round(rect.height * nextDpr);
    if (
      Math.abs(rect.width - width) < 0.5 &&
      Math.abs(rect.height - height) < 0.5 &&
      canvas!.width === nextPixelW &&
      canvas!.height === nextPixelH
    ) {
      refreshReadyCardLayoutCache();
      return;
    }

    const prevW = width || rect.width;
    const prevH = height || rect.height;
    width = rect.width;
    height = rect.height;
    dpr = nextDpr;

    canvas!.width = nextPixelW;
    canvas!.height = nextPixelH;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    refreshReadyCardLayoutCache();

    playerX = phase === 'ready' ? getReadyHippoX() : getPlayHippoX();
    const { minY, maxY } = getPlayableVerticalBounds();
    const yRatio = prevH > 0 ? playerY / prevH : 0.5;
    playerY = clamp(yRatio * height, minY, maxY);
    targetY = clamp((targetY / prevH) * height, minY, maxY);

    for (const g of aerialGates) {
      g.y = getGateLaneY(g.route.laneIndex);
    }

    if (bgClouds.length === 0 || Math.abs(prevW - width) > 140) {
      buildBackgroundClouds();
    }

    if (phase === 'ready') {
      drawReadyScene();
    } else if (phase === 'paused') {
      render();
    } else if (phase === 'landed') {
      drawLandedBackdrop();
    }
  }

  function syncHud(force = false): void {
    if (milesHudEl && (force || miles !== hudLastMiles)) {
      hudLastMiles = miles;
      milesHudEl.textContent = `+${miles}`;
    }

    const showMult = routeLocked && selectedRoute.multiplier === 2;
    if (multiplierBadgeEl && (force || showMult !== hudLastMultVisible)) {
      hudLastMultVisible = showMult;
      multiplierBadgeEl.hidden = !showMult;
    }

    const nextRouteText = routeLocked ? selectedRoute.hudLabel : 'Выберите рейс';
    if (routeHudEl && (force || nextRouteText !== hudLastRouteText)) {
      hudLastRouteText = nextRouteText;
      routeHudEl.textContent = nextRouteText;
    }

    const remaining = Math.max(0, Math.ceil(FLIGHT_DURATION_SEC - elapsedSec));
    if (timerHudEl && (force || remaining !== hudLastTimerSec)) {
      hudLastTimerSec = remaining;
      timerHudEl.textContent = `${remaining} сек`;
    }

    const ratio = clamp(elapsedSec / FLIGHT_DURATION_SEC, 0, 1);
    const qRatio = Math.round(ratio * 400) / 400;
    if (force || qRatio !== hudLastRatio) {
      hudLastRatio = qRatio;
      if (progressBarEl) {
        progressBarEl.style.transform = `scaleX(${qRatio})`;
      }
      if (progressPlaneEl) {
        if (cachedTrackWidth <= 0 && progressPlaneEl.parentElement) {
          cachedTrackWidth = progressPlaneEl.parentElement.clientWidth;
        }
        const tx = cachedTrackWidth > 0 ? qRatio * cachedTrackWidth - 11 : 0;
        progressPlaneEl.style.transform = `translate3d(${tx.toFixed(1)}px, -50%, 0)`;
      }
    }

    if (force || shields !== hudLastShields) {
      hudLastShields = shields;
      shieldIcons.forEach((icon, idx) => {
        const intact = idx < shields;
        icon.classList.toggle('is-lost', !intact);
      });
    }
  }

  function pulseMilesHud(): void {
    if (!milesPillEl) return;
    if (typeof milesPillEl.animate === 'function') {
      milesPillEl.animate(
        [
          { transform: 'scale(1)' },
          { transform: 'scale(1.08)' },
          { transform: 'scale(1)' },
        ],
        { duration: 220, easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)' },
      );
    }
  }

  function ensureSkyMistCanvas(sunYRatio: number): HTMLCanvasElement | null {
    if (skyMistCanvas && Math.abs(sunYRatio - skyMistCenterYRatio) < 0.02) {
      return skyMistCanvas;
    }
    const c = skyMistCanvas ?? document.createElement('canvas');
    c.width = 320;
    c.height = 180;
    const g = c.getContext('2d');
    if (!g) return null;
    g.clearRect(0, 0, c.width, c.height);
    const sx = c.width * 0.5;
    const sy = c.height * sunYRatio;
    const sr = Math.min(c.width * 0.48, c.height * 0.52);
    const grad = g.createRadialGradient(sx, sy, 4, sx, sy, sr);
    grad.addColorStop(0, 'rgba(255, 251, 238, 0.42)');
    grad.addColorStop(0.52, 'rgba(255, 249, 228, 0.16)');
    grad.addColorStop(1, 'rgba(255, 249, 228, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    skyMistCanvas = c;
    skyMistCenterYRatio = sunYRatio;
    return c;
  }

  function drawSkyAtmosphere(): void {
    const sunYRatio = height > 0 ? (phase === 'ready' ? getReadyCardCenterY() / height : 0.48) : 0.48;
    const mist = ensureSkyMistCanvas(sunYRatio);
    if (mist) {
      ctx!.drawImage(mist, 0, 0, width, height);
    }
    drawBgCloudLayer('far');
  }

  function drawBgCloudLayer(layer: 'far' | 'near'): void {
    const cloudImg = assets.cloud;
    for (const c of bgClouds) {
      if (c.layer !== layer) continue;
      ctx!.save();
      ctx!.globalAlpha = c.alpha;
      if (isImageReady(cloudImg)) {
        const { w, h } = getSpriteSize(cloudImg, c.width, 0.48);
        ctx!.translate(c.x, c.y);
        if (c.flip) ctx!.scale(-1, 1);
        ctx!.drawImage(cloudImg, -w * 0.5, -h * 0.5, w, h);
      }
      ctx!.restore();
    }
  }

  function drawPlayer(
    x: number,
    y: number,
    pitchDeg: number,
    alpha = 1,
    overrideWidth?: number,
  ): void {
    const { w, h } = getPlaneDimensions(overrideWidth);

    ctx!.save();
    ctx!.translate(x, y);
    ctx!.rotate((pitchDeg * Math.PI) / 180);
    ctx!.globalAlpha = alpha;

    if (isHippoRigReady() || isImageReady(assets.plane)) {
      drawAnimatedHippoPlane(ctx!, {
        x: 0,
        y: 0,
        width: w,
        height: h,
        timeSec: performance.now() * 0.001,
        throttle: phase === 'playing' ? 1.45 : 1.0,
        seed: 2,
        fallbackImage: assets.plane,
        drawSoftShadow: true,
      });
    } else {
      ctx!.fillStyle = '#F59BC0';
      ctx!.beginPath();
      ctx!.ellipse(0, 0, w * 0.36, h * 0.28, 0, 0, Math.PI * 2);
      ctx!.fill();
    }
    ctx!.restore();
  }

  function getCollectibleMeta(kind: CollectibleKind): {
    img: HTMLImageElement | null;
    targetW: number;
    fallbackRatio: number;
    points: number;
    speed: number;
    rotation: number;
  } {
    switch (kind) {
      case 'ticket':
        return { img: assets.ticket, targetW: 102, fallbackRatio: 0.6, points: 25, speed: 325, rotation: -0.06 };
      case 'pouch':
        return { img: assets.pouch, targetW: 64, fallbackRatio: 1.81, points: 10, speed: 295, rotation: 0.08 };
      case 'jar':
        return { img: assets.jar, targetW: 76, fallbackRatio: 1.18, points: 15, speed: 300, rotation: -0.06 };
      case 'porridge':
        return { img: assets.porridge, targetW: 72, fallbackRatio: 1.29, points: 15, speed: 298, rotation: 0.07 };
      case 'meal':
      default:
        return { img: assets.meal, targetW: 82, fallbackRatio: 1.0, points: 15, speed: 296, rotation: -0.05 };
    }
  }

  function drawCollectibleSprite(
    kind: CollectibleKind,
    x: number,
    y: number,
    targetW: number,
    rotation = 0,
    alpha = 1,
  ): void {
    const meta = getCollectibleMeta(kind);
    const img = meta.img;
    const { w, h } = getSpriteSize(img, targetW, meta.fallbackRatio);

    ctx!.save();
    ctx!.globalAlpha = alpha;
    ctx!.translate(x, y);

    const auraRadius =
      kind === 'ticket' ? Math.max(w, h) * 0.62 : Math.max(w, h) * 0.56;
    const auraSprite = getCollectibleAuraSprite(kind === 'ticket');
    if (auraSprite) {
      ctx!.drawImage(auraSprite, -auraRadius, -auraRadius, auraRadius * 2, auraRadius * 2);
    }

    ctx!.rotate(rotation);

    if (isImageReady(img)) {
      ctx!.drawImage(img, -w * 0.5, -h * 0.5, w, h);
    } else {
      ctx!.fillStyle = kind === 'ticket' ? '#FBE187' : '#64A70B';
      ctx!.beginPath();
      ctx!.arc(0, 0, w * 0.34, 0, Math.PI * 2);
      ctx!.fill();
    }

    ctx!.restore();
  }

  function easeOutFlight(t: number): number {
    const x = clamp(t, 0, 1);
    return 1 - Math.pow(1 - x, 2.2);
  }

  function getReadyCardCenterY(): number {
    return getReadyCardLayout().centerY;
  }

  function getReadyHippoTargetY(): number {
    if (width >= 900) {
      return getReadyCardCenterY();
    }
    const card = getReadyCardLayout();
    if (card.height > 40) {
      return Math.max(76, card.top * 0.52);
    }
    return height * 0.14;
  }

  function getCurrentReadyHippoPose(): {
    x: number;
    y: number;
    pitch: number;
    planeW: number;
    eased: number;
  } {
    const targetX = getReadyHippoX();
    const targetY = getReadyHippoTargetY();
    const planeW = getReadyPlaneWidth();
    const startX = -planeW * 0.68;
    const startY = targetY + 26;
    const reduced = prefersReducedMotion();
    const eased = reduced ? 1 : easeOutFlight(readyArrivalProgress);
    const hoverBlend = reduced
      ? 0
      : clamp((readyArrivalProgress - 0.72) / 0.28, 0, 1);
    const hoverY = Math.sin(readyIdleTime * 2.05) * 10.5 * hoverBlend;
    const hoverPitch = Math.sin(readyIdleTime * 2.05 - 0.5) * 2.1 * hoverBlend;

    const x = startX + (targetX - startX) * eased;
    const arcLift = Math.sin(eased * Math.PI) * -10;
    const y = startY + (targetY - startY) * eased + arcLift + hoverY;
    const pitch = -9.5 + (-5 - -9.5) * eased + hoverPitch;

    return { x, y, pitch, planeW, eased };
  }

  function drawReadyScene(): void {
    // 100% transparent clear so unified .sky-canvas shines seamlessly underneath
    ctx!.clearRect(0, 0, width, height);
    drawSkyAtmosphere();

    drawBgCloudLayer('near');

    const reduced = prefersReducedMotion();
    const stage = getStageBounds();
    const card = getReadyCardLayout();
    const cardCenterY = card.centerY;
    const idleAmp = reduced ? 0 : 8.5;

    // Single airy floating pouch in the right sky flank, forming a clean 3-item triangle
    // with the card's top-right winged spoon and lower-right puree jar (zero clutter)
    if (width >= 980) {
      const rightReveal =
        reduced || readyRightClusterRevealed
          ? 1
          : easeOutFlight(readyArrivalProgress);

      if (rightReveal > 0.01) {
        const rightEdge = Math.min(stage.right, width - 18);
        const rightFlankW = Math.max(0, rightEdge - card.right);
        const scale = clamp(rightFlankW / 285, 0.74, 1.04);
        const slideIn = (1 - rightReveal) * 26;

        const bob = Math.sin(readyIdleTime * 1.75 + 1.2) * idleAmp;
        const pouchW = Math.round(78 * scale);
        const pouchX =
          Math.min(
            card.right + rightFlankW * 0.66,
            rightEdge - pouchW * 0.5 - 12,
          ) + slideIn;
        const pouchY = cardCenterY - 8 + bob;

        drawCollectibleSprite('pouch', pouchX, pouchY, pouchW, 0.11, 0.97 * rightReveal);
      }
    }

    // Charismatic Hippo Pilot glides cleanly in from off-screen left & hovers beside (desktop) or above (mobile) the ready card
    if (!reduced && !readyHasEntered && readyArrivalProgress <= 0.001) {
      return;
    }

    if (width >= 760) {
      const pose = getCurrentReadyHippoPose();
      drawPlayer(pose.x, pose.y, pose.pitch, 1, pose.planeW);
    } else {
      const mobilePlaneW = clamp(width * 0.46, 158, 194);
      const eased = reduced ? 1 : easeOutFlight(readyArrivalProgress);
      const startX = -mobilePlaneW * 0.6;
      const targetX = width * 0.5;
      const x = startX + (targetX - startX) * eased;
      const bob = reduced ? 0 : Math.sin(readyIdleTime * 2.15) * 7.5;
      const hoverPitch = reduced ? 0 : Math.cos(readyIdleTime * 2.15) * 2.1;
      const targetY = Math.max(82, card.top - mobilePlaneW * 0.48);
      const y = targetY + Math.sin(eased * Math.PI) * -10 + bob;
      const pitch = -8 + (-3.5 - -8) * eased + hoverPitch;
      drawPlayer(x, y, pitch, 1, mobilePlaneW);
    }
  }

  function stopReadyLoop(): void {
    if (readyRafId) {
      window.cancelAnimationFrame(readyRafId);
      readyRafId = 0;
    }
  }

  function readyLoop(now: number): void {
    if (phase !== 'ready' || !readyInViewport || modalLocked || document.hidden || prefersReducedMotion()) {
      readyRafId = 0;
      return;
    }

    const rawDt = readyLastTs ? (now - readyLastTs) / 1000 : 0.016;
    readyLastTs = now;
    const dt = clamp(rawDt, 0, 0.05);

    if (readyArrivalActive) {
      readyArrivalElapsed += dt;
      readyArrivalProgress = clamp(readyArrivalElapsed / READY_ARRIVAL_DUR, 0, 1);
      if (readyArrivalProgress >= 1) {
        readyArrivalProgress = 1;
        readyArrivalActive = false;
        readyRightClusterRevealed = true;
      }
    }

    readyIdleTime += dt;
    drawReadyScene();
    readyRafId = window.requestAnimationFrame(readyLoop);
  }

  function startReadyLoop(): void {
    if (phase !== 'ready' || !readyInViewport || prefersReducedMotion()) {
      return;
    }
    if (readyRafId) return;
    readyLastTs = performance.now();
    readyRafId = window.requestAnimationFrame(readyLoop);
  }

  function triggerReadyArrival(): void {
    if (phase !== 'ready') return;

    const r = rootEl.getBoundingClientRect();
    const actuallyVisible = r.top < window.innerHeight && r.bottom > 0;
    readyInViewport = actuallyVisible;

    if (prefersReducedMotion() || r.bottom <= 0) {
      readyHasEntered = true;
      readyArrivalActive = false;
      readyArrivalProgress = 1;
      readyRightClusterRevealed = true;
      stopReadyLoop();
      drawReadyScene();
      return;
    }

    if (readyHasEntered) {
      if (actuallyVisible) startReadyLoop();
      return;
    }

    readyHasEntered = true;
    readyArrivalActive = true;
    readyArrivalElapsed = 0;
    readyArrivalProgress = 0;
    if (actuallyVisible) {
      startReadyLoop();
    }
  }

  function drawLandedBackdrop(): void {
    ctx!.clearRect(0, 0, width, height);
    drawSkyAtmosphere();
    drawBgCloudLayer('near');
    if (width >= 760) {
      drawPlayer(getPlayHippoX(), height * 0.5, -3, 0.92, getPlayPlaneWidth());
    }
  }

  function syncGateDomLayer(): void {
    if (!gatesLayerEl) return;
    if (aerialGates.length === 0 || (phase !== 'playing' && phase !== 'paused')) {
      gatesLayerEl.hidden = true;
      return;
    }

    gatesLayerEl.hidden = false;
    let closestGate: AerialGate | null = null;
    if (gatePhaseActive) {
      let bestDist = Infinity;
      for (const g of aerialGates) {
        const d = Math.abs(playerY - g.y);
        if (d < bestDist) {
          bestDist = d;
          closestGate = g;
        }
      }
    }

    const byLane: Array<AerialGate | null> = [null, null, null];
    for (let i = 0; i < aerialGates.length; i++) {
      const g = aerialGates[i];
      byLane[g.route.laneIndex] = g;
    }

    for (let laneIdx = 0; laneIdx < 3; laneIdx++) {
      const el = gateNodesByLane[laneIdx];
      if (!el) continue;
      const gate = byLane[laneIdx];
      if (!gate || gate.fade <= 0.01) {
        if (el.style.visibility !== 'hidden') {
          el.style.opacity = '0';
          el.style.visibility = 'hidden';
          el.classList.remove('is-focused');
        }
        continue;
      }

      const focus = Math.max(gate.hoverBlend, gate.state === 'chosen' ? 1 : 0);
      const scale = 1 + focus * 0.055;
      el.style.visibility = 'visible';
      el.style.opacity = gate.fade.toFixed(3);
      el.style.transform = `translate3d(${gate.x.toFixed(1)}px, ${gate.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(4)})`;
      el.classList.toggle('is-focused', gate === closestGate || gate.state === 'chosen');
    }
  }

  function spawnOpeningCloudPortals(): void {
    const { minY, maxY } = getPlayableVerticalBounds();
    const laneH = (maxY - minY) / 3;
    const isNarrow = width <= 640;
    const gateW = isNarrow ? clamp(width * 0.5, 178, 212) : clamp(width * 0.22, 268, 326);
    const gateH = clamp(laneH * 0.56, 72, 88);
    // On narrow mobile viewports, spawn fully inside right viewport edge so route labels are 100% readable
    const startX = isNarrow ? width - gateW * 0.52 : width + gateW * 0.56;
    const travelDistance = Math.max(120, startX - getPlayHippoX());
    const speed = travelDistance / (isNarrow ? GATE_TRAVEL_SEC + 0.55 : GATE_TRAVEL_SEC);

    aerialGates = SKY_ARCADE_ROUTES.map((route) => ({
      route,
      x: startX,
      y: getGateLaneY(route.laneIndex),
      width: gateW,
      height: gateH,
      speed,
      state: 'incoming',
      fade: 1,
      hoverBlend: route.laneIndex === 1 ? 1 : 0,
    }));
  }

  function lockRouteFromGate(chosen: AerialGate): void {
    if (routeLocked) return;

    routeLocked = true;
    gatePhaseActive = false;
    selectedRoute = chosen.route;

    for (const g of aerialGates) {
      g.state = g === chosen ? 'chosen' : 'dismissed';
    }

    const burstX = playerX + 28;
    const burstY = playerY;
    const palette =
      chosen.route.theme === 'gold'
        ? ['#FBE187', '#EEA93B', '#FFFFFF']
        : chosen.route.theme === 'green'
          ? ['#64A70B', '#99C221', '#FBE187', '#FFFFFF']
          : ['#62A8E5', '#BEE3FC', '#FFFFFF', '#FBE187'];

    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.25;
      const speed = 110 + Math.random() * 110;
      sparkles.push({
        x: burstX,
        y: burstY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4.2 + Math.random() * 2.8,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.25,
        color: palette[i % palette.length],
      });
    }

    rings.push({
      x: burstX,
      y: burstY,
      radius: 18,
      maxRadius: 96,
      life: 0,
      maxLife: 0.52,
      color: chosen.route.theme === 'green' ? '#64A70B' : '#EEA93B',
    });

    activeBanner = {
      text: `Курс выбран: ${chosen.route.bannerLabel}!`,
      subtext:
        chosen.route.multiplier === 2
          ? 'Продукты Gipopo ×2 · Билет +50 Гипомиль'
          : 'Собирайте продукты Gipopo и облетайте тучки и змеев',
      accent:
        chosen.route.theme === 'green'
          ? '#64A70B'
          : chosen.route.theme === 'gold'
            ? '#EEA93B'
            : '#263B59',
      life: 0,
      maxLife: 1.55,
    };

    collectibleCooldown = 0.2;
    stormCooldown = 1.05;
    syncHud();
  }

  function spawnCollectible(pace: number): void {
    const { minY, maxY } = getPlayableVerticalBounds();
    const lanes = 4;
    const laneH = (maxY - minY) / lanes;

    const candidateLanes: number[] = [];
    for (let i = 0; i < lanes; i++) {
      const cy = minY + (i + 0.5) * laneH;
      const blockedByStorm = obstacles.some(
        (s) => s.x > width * 0.65 && Math.abs(s.y - cy) < laneH * 0.85,
      );
      if (!blockedByStorm) {
        candidateLanes.push(i);
      }
    }

    const pool = candidateLanes.length > 0 ? candidateLanes : [0, 1, 2, 3];
    const filtered =
      pool.length > 1 ? pool.filter((l) => l !== lastCollectibleLane) : pool;
    const lane = filtered[Math.floor(Math.random() * filtered.length)];
    lastCollectibleLane = lane;

    // Core gameplay collectibles: Gipopo product lineup + rare golden Sochi Park ticket jackpot
    const roll = Math.random();
    const kind: CollectibleKind =
      roll < 0.12
        ? 'ticket'
        : roll < 0.36
          ? 'pouch'
          : roll < 0.59
            ? 'jar'
            : roll < 0.8
              ? 'porridge'
              : 'meal';
    const meta = getCollectibleMeta(kind);
    const { w, h } = getSpriteSize(meta.img, meta.targetW, meta.fallbackRatio);
    const baseY = clamp(
      minY + (lane + 0.5) * laneH + (Math.random() - 0.5) * (laneH * 0.24),
      minY + 14,
      maxY - 14,
    );

    const speedScale = clamp(width / 1180, 0.85, 1.25);

    collectibles.push({
      id: nextEntityId++,
      kind,
      x: width + w * 0.7,
      baseY,
      y: baseY,
      width: w,
      height: h,
      speed: meta.speed * pace * speedScale,
      bobPhase: Math.random() * Math.PI * 2,
      bobAmp: kind === 'ticket' ? 7 : 5,
      rotation: meta.rotation,
      collected: false,
    });
  }

  function spawnSkyObstacle(pace: number): void {
    const { minY, maxY } = getPlayableVerticalBounds();
    const lanes = 4;
    const laneH = (maxY - minY) / lanes;

    const nearbyObstacles = obstacles.filter((s) => s.x > width - 240);
    if (nearbyObstacles.length >= 3) {
      return;
    }

    const occupiedLanes = new Set<number>();
    nearbyObstacles.forEach((s) => {
      const approxLane = clamp(Math.floor((s.baseY - minY) / laneH), 0, lanes - 1);
      occupiedLanes.add(approxLane);
    });

    const available: number[] = [];
    for (let i = 0; i < lanes; i++) {
      if (!occupiedLanes.has(i)) available.push(i);
    }
    if (available.length <= 1) {
      return;
    }

    const preferred =
      available.length > 1
        ? available.filter((l) => l !== lastStormLane)
        : available;
    const lane = preferred[Math.floor(Math.random() * preferred.length)];
    lastStormLane = lane;

    // Clean pair of obstacles: Storm Clouds & Fluttering Kites (alternating naturally)
    const kind: ObstacleKind =
      lastObstacleKind === 'storm'
        ? Math.random() < 0.65
          ? 'kite'
          : 'storm'
        : lastObstacleKind === 'kite'
          ? Math.random() < 0.65
            ? 'storm'
            : 'kite'
          : Math.random() < 0.52
            ? 'storm'
            : 'kite';
    lastObstacleKind = kind;

    const speedScale = clamp(width / 1180, 0.85, 1.25);

    const obsW =
      kind === 'kite'
        ? clamp(width * 0.095, 98, 126)
        : clamp(width * 0.118, 114, 152);
    const obsH = kind === 'kite' ? obsW * 1.05 : obsW * 0.6;
    const baseSpeed = kind === 'kite' ? 335 : 385;
    const bobAmp = kind === 'kite' ? 14 : 0;

    const baseY = clamp(
      minY + (lane + 0.5) * laneH + (Math.random() - 0.5) * (laneH * 0.16),
      minY + obsH * 0.42,
      maxY - obsH * 0.42,
    );

    obstacles.push({
      id: nextEntityId++,
      kind,
      x: width + obsW * 0.62,
      baseY,
      y: baseY,
      width: obsW,
      height: obsH,
      speed: baseSpeed * pace * speedScale,
      bobPhase: Math.random() * Math.PI * 2,
      bobAmp,
      warnRemaining: WARNING_DURATION_SEC,
      hit: false,
    });
  }

  function spawnPickupEffects(
    x: number,
    y: number,
    kind: CollectibleKind,
    awarded: number,
  ): void {
    const count = kind === 'ticket' ? 14 : 9;
    const palette =
      kind === 'ticket'
        ? ['#FBE187', '#EEA93B', '#FFFFFF', '#99C221']
        : ['#64A70B', '#99C221', '#FBE187', '#FFFFFF'];

    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = (kind === 'ticket' ? 110 : 82) + Math.random() * 75;
      sparkles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: (kind === 'ticket' ? 4.8 : 3.6) + Math.random() * 2.4,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.22,
        color: palette[i % palette.length],
      });
    }

    if (kind === 'ticket') {
      rings.push({
        x,
        y,
        radius: 14,
        maxRadius: 72,
        life: 0,
        maxLife: 0.46,
        color: '#FFB800',
      });
    }

    floatingScores.push({
      x,
      y: y - 10,
      vy: -58,
      text: `+${awarded}`,
      color: kind === 'ticket' ? '#D97706' : '#046A38',
      life: 0,
      maxLife: 0.8,
      scale: kind === 'ticket' ? 1.26 : selectedRoute.multiplier === 2 ? 1.12 : 1,
    });
  }

  function spawnObstacleBumpPuffs(x: number, y: number, kind: ObstacleKind): void {
    const colors =
      kind === 'kite'
        ? ['#FBE187', '#F59BC0', '#EEA93B', '#FFFFFF']
        : ['#C7DDF5', '#FFFFFF'];

    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.35;
      const speed = 55 + Math.random() * 60;
      puffs.push({
        x,
        y,
        vx: Math.cos(angle) * speed - 30,
        vy: Math.sin(angle) * speed,
        radius: 7 + Math.random() * 6,
        alpha: 0.82,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.16,
        color: colors[i % colors.length],
      });
    }
  }

  function finishFlight(earlyLanding: boolean): void {
    document.documentElement.classList.remove('gp-game-playing');
    stopReadyLoop();
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    phase = 'landed';
    rootEl.dataset.arcadeState = 'landed';
    resizeCanvas();
    keyUpHeld = false;
    keyDownHeld = false;
    pointerControlActive = false;

    if (hudEl) hudEl.hidden = true;
    if (gatesLayerEl) gatesLayerEl.hidden = true;
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (readyOverlay) readyOverlay.hidden = true;
    if (finishOverlay) finishOverlay.hidden = false;

    syncHud();
    drawLandedBackdrop();

    if (finishTitleEl) {
      finishTitleEl.textContent = selectedRoute.landingTitle;
    }
    if (finishMilesEl) {
      finishMilesEl.textContent = `+${miles} Гипомиль`;
    }
    if (finishNoteEl) {
      finishNoteEl.textContent = earlyLanding
        ? `Небесные преграды позади — загрузите чек Gipopo, чтобы сохранить мили и участвовать в розыгрыше «${selectedRoute.prizeName}»`
        : `Загрузите чек Gipopo, чтобы сохранить мили и участвовать в розыгрыше «${selectedRoute.prizeName}»`;
    }
  }

  function resetToReady(isInitialMount = false): void {
    document.documentElement.classList.remove('gp-game-playing');
    stopReadyLoop();
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    phase = 'ready';
    rootEl.dataset.arcadeState = 'ready';
    routeLocked = false;
    gatePhaseActive = false;
    selectedRoute = SKY_ARCADE_ROUTES[1];
    elapsedSec = 0;
    miles = 0;
    spoonsCaught = 0;
    ticketsCaught = 0;
    shields = MAX_SHIELDS;
    invulnRemaining = 0;
    shakeRemaining = 0;
    keyUpHeld = false;
    keyDownHeld = false;
    pointerControlActive = false;

    aerialGates = [];
    collectibles = [];
    obstacles = [];
    lastObstacleKind = null;
    puffs = [];
    sparkles = [];
    rings = [];
    floatingScores = [];
    activeBanner = null;

    if (!isInitialMount) {
      readyHasEntered = true;
      readyArrivalActive = false;
      readyArrivalProgress = 1;
      readyRightClusterRevealed = true;
    } else if (prefersReducedMotion()) {
      readyHasEntered = true;
      readyArrivalActive = false;
      readyArrivalProgress = 1;
      readyRightClusterRevealed = true;
    }

    // Sync canvas to the compact ready-stage height immediately
    resizeCanvas();

    playerX = getReadyHippoX();
    playerY = height * 0.5;
    targetY = playerY;
    playerVy = 0;
    playerPitch = 0;
    playerVisualWidth = getReadyPlaneWidth();

    buildBackgroundClouds();
    syncHud();

    if (hudEl) hudEl.hidden = true;
    if (gatesLayerEl) gatesLayerEl.hidden = true;
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (finishOverlay) finishOverlay.hidden = true;
    if (readyOverlay) readyOverlay.hidden = false;

    drawReadyScene();

    if (!isInitialMount) {
      startReadyLoop();
    }
  }

  function pauseFlight(): void {
    if (phase !== 'playing') return;

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    phase = 'paused';
    rootEl.dataset.arcadeState = 'paused';
    document.documentElement.classList.remove('gp-game-playing');
    keyUpHeld = false;
    keyDownHeld = false;

    if (pauseMetaEl) {
      const routeInfo = routeLocked ? selectedRoute.bannerLabel : 'Выбор маршрута';
      pauseMetaEl.textContent = `${routeInfo} · Собрано +${miles} Гипомиль`;
    }
    if (pauseOverlay) pauseOverlay.hidden = false;
  }

  function resumeFlight(): void {
    if (phase !== 'paused') return;

    phase = 'playing';
    rootEl.dataset.arcadeState = 'playing';
    document.documentElement.classList.add('gp-game-playing');
    if (pauseOverlay) pauseOverlay.hidden = true;

    lastTs = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  function startFlight(): void {
    if (phase === 'playing') return;
    ensureGameAssetsLoaded();

    document.documentElement.classList.remove('gp-game-playing');
    stopReadyLoop();
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    const prevReadyPose = getCurrentReadyHippoPose();
    readyHasEntered = true;
    readyArrivalActive = false;
    readyArrivalProgress = 1;
    readyRightClusterRevealed = true;

    phase = 'playing';
    rootEl.dataset.arcadeState = 'playing';
    document.documentElement.classList.add('gp-game-playing');

    // Expand canvas synchronously to full playable height before computing lanes & portals
    resizeCanvas();

    // Smoothly center the game stage in the viewport so previous section CTA scrolls cleanly away
    const targetOffset = -Math.max(0, Math.round((window.innerHeight - rootEl.offsetHeight) * 0.5));
    const lenis = getLenis();
    if (lenis) {
      lenis.scrollTo(rootEl, { offset: targetOffset, duration: 0.72 });
    } else {
      rootEl.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    }

    routeLocked = false;
    gatePhaseActive = true;
    selectedRoute = SKY_ARCADE_ROUTES[1];
    elapsedSec = 0;
    miles = 0;
    spoonsCaught = 0;
    ticketsCaught = 0;
    shields = MAX_SHIELDS;
    invulnRemaining = 0;
    shakeRemaining = 0;
    puffSpawnAccum = 0;

    aerialGates = [];
    collectibles = [];
    obstacles = [];
    lastObstacleKind = null;
    puffs = [];
    sparkles = [];
    rings = [];
    floatingScores = [];
    activeBanner = null;

    const { minY, maxY } = getPlayableVerticalBounds();
    // Start smoothly from the exact ready-screen position so takeoff has zero jump
    playerX = prevReadyPose.x > 0 ? prevReadyPose.x : getReadyHippoX();
    playerY = width >= 900 ? clamp(prevReadyPose.y, minY, maxY) : (minY + maxY) * 0.5;
    targetY = playerY;
    playerVy = 0;
    playerPitch = -5;
    playerVisualWidth = getReadyPlaneWidth();
    collectibleCooldown = 0.2;
    stormCooldown = 0.55;
    lastStormLane = -1;
    lastCollectibleLane = -1;

    if (readyOverlay) readyOverlay.hidden = true;
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (finishOverlay) finishOverlay.hidden = true;
    if (hudEl) hudEl.hidden = false;
    if (gatesLayerEl) gatesLayerEl.hidden = false;

    spawnOpeningCloudPortals();
    syncGateDomLayer();

    cachedRootTop = rootEl.getBoundingClientRect().top;
    cachedTrackWidth = progressPlaneEl?.parentElement?.clientWidth || 0;
    syncHud(true);
    lastTs = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  function runInstantReducedMotionDemo(): void {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    selectedRoute = SKY_ARCADE_ROUTES[1];
    routeLocked = true;
    gatePhaseActive = false;
    elapsedSec = FLIGHT_DURATION_SEC;
    spoonsCaught = 4;
    ticketsCaught = 1;
    miles = (spoonsCaught * 10 + ticketsCaught * 25) * selectedRoute.multiplier;
    shields = MAX_SHIELDS;
    finishFlight(false);
  }

  function update(dt: number): void {
    elapsedSec = Math.min(FLIGHT_DURATION_SEC, elapsedSec + dt);

    // Smoothly pull Hippo Pilot back from ready-grid X to full-screen flight X & scale on takeoff!
    const targetPlayW = getPlayPlaneWidth();
    const targetPlayX = getPlayHippoX();
    playerVisualWidth += (targetPlayW - playerVisualWidth) * Math.min(1, dt * 6.5);
    playerX += (targetPlayX - playerX) * Math.min(1, dt * 4.2);

    const progress = elapsedSec / FLIGHT_DURATION_SEC;
    const finaleBoost = elapsedSec > 13 ? ((elapsedSec - 13) / 7) * 0.36 : 0;
    const pace = 1.2 + progress * 0.28 + finaleBoost;

    for (const c of bgClouds) {
      c.x -= 155 * c.speedFactor * pace * dt;
      if (c.x < -c.width * 0.6) {
        c.x = width + c.width * 0.6;
      }
    }

    const { minY, maxY } = getPlayableVerticalBounds();
    const keyDir = (keyDownHeld ? 1 : 0) - (keyUpHeld ? 1 : 0);

    if (keyDir !== 0) {
      pointerControlActive = false;
      const desiredVy = keyDir * 520;
      playerVy += (desiredVy - playerVy) * Math.min(1, dt * 15);
      playerY += playerVy * dt;
      targetY = playerY;
    } else if (pointerControlActive) {
      const diff = targetY - playerY;
      const desiredVy = clamp(diff * 12.5, -720, 720);
      playerVy += (desiredVy - playerVy) * Math.min(1, dt * 18);
      playerY += playerVy * dt;
    } else {
      playerVy *= Math.pow(0.08, dt);
      playerY += playerVy * dt;
    }

    if (playerY < minY) {
      playerY = minY;
      if (playerVy < 0) playerVy = 0;
    } else if (playerY > maxY) {
      playerY = maxY;
      if (playerVy > 0) playerVy = 0;
    }

    const desiredPitch = clamp((playerVy / 400) * 14, -14, 14);
    playerPitch += (desiredPitch - playerPitch) * Math.min(1, dt * 11);

    puffSpawnAccum += dt;
    if (puffSpawnAccum >= 0.052) {
      puffSpawnAccum = 0;
      const { w: pw } = getPlaneDimensions();
      const rad = (playerPitch * Math.PI) / 180;
      const tailOffsetX = -pw * 0.44;
      const tailOffsetY = 8;
      const emitX =
        playerX + tailOffsetX * Math.cos(rad) - tailOffsetY * Math.sin(rad);
      const emitY =
        playerY + tailOffsetX * Math.sin(rad) + tailOffsetY * Math.cos(rad);

      puffs.push({
        x: emitX,
        y: emitY + (Math.random() - 0.5) * 6,
        vx: -130 * pace - Math.random() * 35,
        vy: (Math.random() - 0.5) * 16,
        radius: 4.5 + Math.random() * 3.5,
        alpha: 0.72,
        life: 0,
        maxLife: 0.48 + Math.random() * 0.18,
        color: '#FFFFFF',
      });
    }

    if (invulnRemaining > 0) invulnRemaining = Math.max(0, invulnRemaining - dt);
    if (shakeRemaining > 0) shakeRemaining = Math.max(0, shakeRemaining - dt);

    const { w: planeW, h: planeH } = getPlaneDimensions();
    const playerHalfW = planeW * 0.34;
    const playerHalfH = planeH * 0.34;
    const pickupHalfW = planeW * 0.44;
    const pickupHalfH = planeH * 0.44;

    // Phase 1: Update Cloud Destination Portals & detect fly-through
    if (aerialGates.length > 0) {
      let closestGateForHover: AerialGate | null = null;
      if (gatePhaseActive) {
        let bestHoverDist = Infinity;
        for (const g of aerialGates) {
          const d = Math.abs(playerY - g.y);
          if (d < bestHoverDist) {
            bestHoverDist = d;
            closestGateForHover = g;
          }
        }
      }

      let gateCrossedPlane = false;
      for (const g of aerialGates) {
        g.x -= g.speed * dt;
        const targetHover = g === closestGateForHover || g.state === 'chosen' ? 1 : 0;
        g.hoverBlend += (targetHover - g.hoverBlend) * Math.min(1, dt * 11);

        if (g.state === 'dismissed') {
          g.fade = Math.max(0, g.fade - dt * 3.2);
        } else if (g.state === 'chosen') {
          g.fade = Math.max(0, g.fade - dt * 1.9);
        }

        if (gatePhaseActive && g.state === 'incoming') {
          const leadingEdgeX = g.x - g.width * 0.48;
          if (leadingEdgeX <= playerX + planeW * 0.34) {
            if (Math.abs(playerY - g.y) <= g.height * 0.66) {
              lockRouteFromGate(g);
            } else if (leadingEdgeX <= playerX - 24) {
              gateCrossedPlane = true;
            }
          }
        }
      }

      // Safety fallback: auto-lock nearest lane if flown strictly between capsules
      if (gatePhaseActive && gateCrossedPlane) {
        let nearest = aerialGates[1] ?? aerialGates[0];
        let bestDist = Infinity;
        for (const g of aerialGates) {
          const d = Math.abs(playerY - g.y);
          if (d < bestDist) {
            bestDist = d;
            nearest = g;
          }
        }
        if (nearest) {
          lockRouteFromGate(nearest);
        }
      }

      compactInPlace(aerialGates, (g) => g.fade > 0.01 && g.x > -g.width);
    }

    // Phase 2: Spawn spoons, bonus tickets & storm clouds
    if (routeLocked && elapsedSec < FLIGHT_DURATION_SEC - 1.1) {
      collectibleCooldown -= dt;
      if (collectibleCooldown <= 0) {
        spawnCollectible(pace);
        const baseInterval = elapsedSec > 13 ? 0.44 : 0.6;
        collectibleCooldown = baseInterval + Math.random() * 0.18;
      }

      stormCooldown -= dt;
      if (stormCooldown <= 0) {
        spawnSkyObstacle(pace);
        const baseStorm = elapsedSec > 13 ? 0.62 : 0.96;
        stormCooldown = baseStorm + Math.random() * 0.24;
      }
    }

    // Collectibles
    for (const item of collectibles) {
      item.x -= item.speed * dt;
      item.bobPhase += dt * 3.8;
      item.y = item.baseY + Math.sin(item.bobPhase) * item.bobAmp;

      if (!item.collected) {
        const dx = Math.abs(item.x - playerX);
        const dy = Math.abs(item.y - playerY);
        if (
          dx < pickupHalfW + item.width * 0.38 &&
          dy < pickupHalfH + item.height * 0.38
        ) {
          item.collected = true;
          const baseReward = getCollectibleMeta(item.kind).points;
          const awarded = baseReward * selectedRoute.multiplier;
          miles += awarded;
          if (item.kind === 'ticket') {
            ticketsCaught += 1;
          } else {
            spoonsCaught += 1;
          }
          spawnPickupEffects(item.x, item.y, item.kind, awarded);
          pulseMilesHud();
        }
      }
    }
    compactInPlace(collectibles, (c) => !c.collected && c.x > -c.width);

    // Sky Obstacles (Storm clouds & fluttering kites)
    let earlyLandingTriggered = false;
    for (const obs of obstacles) {
      if (obs.warnRemaining > 0) {
        obs.warnRemaining = Math.max(0, obs.warnRemaining - dt);
        continue;
      }

      obs.x -= obs.speed * dt;
      if (obs.bobAmp > 0) {
        obs.bobPhase += dt * 2.6;
        obs.y = clamp(
          obs.baseY + Math.sin(obs.bobPhase) * obs.bobAmp,
          minY + 14,
          maxY - 14,
        );
      }

      if (!obs.hit && invulnRemaining <= 0) {
        const dx = Math.abs(obs.x - playerX);
        const dy = Math.abs(obs.y - playerY);
        const hitW = obs.width * 0.34;
        const hitH = obs.height * 0.34;
        if (dx < playerHalfW + hitW && dy < playerHalfH + hitH) {
          obs.hit = true;
          shields = Math.max(0, shields - 1);
          invulnRemaining = INVULN_DURATION_SEC;
          shakeRemaining = SHAKE_DURATION_SEC;
          spawnObstacleBumpPuffs((playerX + obs.x) * 0.5, (playerY + obs.y) * 0.5, obs.kind);
          if (shields <= 0) {
            earlyLandingTriggered = true;
          }
        }
      }
    }
    compactInPlace(obstacles, (s) => s.x > -s.width * 1.3);

    // Particles
    for (const p of puffs) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.radius += dt * 11;
    }
    compactInPlace(puffs, (p) => p.life < p.maxLife);

    for (const s of sparkles) {
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.22, dt);
      s.vy *= Math.pow(0.22, dt);
    }
    compactInPlace(sparkles, (s) => s.life < s.maxLife);

    for (const r of rings) {
      r.life += dt;
      const t = r.life / r.maxLife;
      r.radius = 14 + (r.maxRadius - 14) * (1 - Math.pow(1 - t, 3));
    }
    compactInPlace(rings, (r) => r.life < r.maxLife);

    for (const f of floatingScores) {
      f.life += dt;
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.35, dt);
    }
    compactInPlace(floatingScores, (f) => f.life < f.maxLife);

    if (activeBanner) {
      activeBanner.life += dt;
      if (activeBanner.life >= activeBanner.maxLife) {
        activeBanner = null;
      }
    }

    syncHud();

    if (earlyLandingTriggered) {
      finishFlight(true);
      return;
    }

    if (elapsedSec >= FLIGHT_DURATION_SEC) {
      finishFlight(false);
    }
  }

  function render(): void {
    ctx!.save();

    if (shakeRemaining > 0) {
      const intensity = (shakeRemaining / SHAKE_DURATION_SEC) * 5;
      const sx = (Math.random() - 0.5) * 2 * intensity;
      const sy = (Math.random() - 0.5) * 2 * intensity;
      ctx!.translate(sx, sy);
    }

    // Transparent clear so unified .sky-canvas flows seamlessly behind the game!
    ctx!.clearRect(-12, -12, width + 24, height + 24);
    drawSkyAtmosphere();
    drawBgCloudLayer('near');

    // Tail puffs
    for (const p of puffs) {
      const t = p.life / p.maxLife;
      ctx!.save();
      ctx!.globalAlpha = p.alpha * (1 - t);
      ctx!.fillStyle = p.color;
      ctx!.beginPath();
      ctx!.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx!.fill();
      ctx!.restore();
    }

    // Sync crisp HTML/CSS + 3D Sky Hoop route gates (replaces 2D canvas drawing)
    syncGateDomLayer();

    // Collectibles
    for (const item of collectibles) {
      drawCollectibleSprite(item.kind, item.x, item.y, item.width, item.rotation);
    }

    // Sky obstacles (Storm clouds & fluttering kites) + right-edge warnings
    for (const obs of obstacles) {
      if (obs.warnRemaining > 0) {
        const progress = 1 - obs.warnRemaining / WARNING_DURATION_SEC;
        drawWarningBadge(ctx!, width - 32, obs.y, progress, obs.kind);
      } else if (obs.kind === 'kite') {
        drawSkyKiteSprite(
          ctx!,
          obs.x,
          obs.y,
          obs.width,
          obs.height,
          elapsedSec,
          obs.bobPhase,
          obs.hit ? 0.55 : 1,
        );
      } else {
        drawStormCloudSprite(
          ctx!,
          obs.x,
          obs.y,
          obs.width,
          obs.height,
          obs.hit ? 0.65 : 1,
        );
      }
    }

    // Player Hippo Pilot (always crisp above all background clouds!)
    let playerAlpha = 1;
    if (invulnRemaining > 0) {
      playerAlpha = 0.48 + 0.48 * Math.abs(Math.sin(invulnRemaining * 16));
    }
    drawPlayer(playerX, playerY, playerPitch, playerAlpha);

    // Rings
    for (const r of rings) {
      const t = r.life / r.maxLife;
      ctx!.save();
      ctx!.globalAlpha = (1 - t) * 0.85;
      ctx!.strokeStyle = r.color;
      ctx!.lineWidth = 3.2 * (1 - t * 0.5);
      ctx!.beginPath();
      ctx!.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx!.stroke();
      ctx!.restore();
    }

    // Sparkles
    for (const s of sparkles) {
      const t = s.life / s.maxLife;
      ctx!.save();
      ctx!.globalAlpha = 1 - t;
      ctx!.fillStyle = s.color;
      ctx!.beginPath();
      ctx!.arc(s.x, s.y, s.size * (1 - t * 0.4), 0, Math.PI * 2);
      ctx!.fill();
      ctx!.restore();
    }

    // Floating score popups
    for (const f of floatingScores) {
      const t = f.life / f.maxLife;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      ctx!.save();
      ctx!.globalAlpha = clamp(alpha, 0, 1);
      ctx!.font = `800 ${Math.round(21 * f.scale)}px Manrope, sans-serif`;
      ctx!.textAlign = 'center';
      ctx!.textBaseline = 'middle';
      ctx!.lineWidth = 4;
      ctx!.strokeStyle = 'rgba(255, 255, 255, 0.94)';
      ctx!.strokeText(f.text, f.x, f.y);
      ctx!.fillStyle = f.color;
      ctx!.fillText(f.text, f.x, f.y);
      ctx!.restore();
    }

    // Celebratory route lock-in banner
    if (activeBanner) {
      const t = activeBanner.life / activeBanner.maxLife;
      const fadeIn = clamp(t / 0.14, 0, 1);
      const fadeOut = t > 0.74 ? clamp(1 - (t - 0.74) / 0.26, 0, 1) : 1;
      const alpha = fadeIn * fadeOut;
      const yOffset = (1 - fadeIn) * 10 - t * 14;
      const bx = width * 0.5;
      const by = Math.max(176, height * 0.24) + yOffset;

      ctx!.save();
      ctx!.globalAlpha = alpha;
      const pillW = Math.min(width - 40, Math.max(260, activeBanner.text.length * 10.5 + 48));
      const pillH = 62;

      drawRoundedRectPath(ctx!, bx - pillW * 0.5, by - pillH * 0.5, pillW, pillH, 24);
      ctx!.fillStyle = 'rgba(255, 255, 255, 0.96)';
      ctx!.fill();
      ctx!.lineWidth = 2;
      ctx!.strokeStyle = activeBanner.accent;
      ctx!.stroke();

      ctx!.textAlign = 'center';
      ctx!.textBaseline = 'middle';
      ctx!.font = '800 17px Manrope, sans-serif';
      ctx!.fillStyle = '#263B59';
      ctx!.fillText(activeBanner.text, bx, by - 9, pillW - 24);

      ctx!.font = '700 13px Manrope, sans-serif';
      ctx!.fillStyle = activeBanner.accent;
      ctx!.fillText(activeBanner.subtext, bx, by + 13, pillW - 24);
      ctx!.restore();
    }

    ctx!.restore();
  }

  function loop(now: number): void {
    if (phase !== 'playing') {
      rafId = 0;
      return;
    }

    const rawDt = (now - lastTs) / 1000;
    lastTs = now;
    const dt = clamp(rawDt, 0, 0.05);

    update(dt);
    if (phase === 'playing') {
      render();
      rafId = window.requestAnimationFrame(loop);
    }
  }

  // Pointer & touch steering (ignore clicks/hovers on HUD Pause/Stop buttons)
  const isInteractiveOverlayTarget = (target: EventTarget | null): boolean => {
    const el = target as HTMLElement | null;
    return Boolean(el && el.closest('button, a, [data-arcade-hud-controls]'));
  };

  const updateTargetFromClientY = (clientY: number): void => {
    const { minY, maxY } = getPlayableVerticalBounds();
    targetY = clamp(clientY - cachedRootTop, minY, maxY);
    pointerControlActive = true;
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (phase !== 'playing') return;
    if (isInteractiveOverlayTarget(event.target)) return;
    if (event.pointerType === 'touch') {
      event.preventDefault();
    }
    updateTargetFromClientY(event.clientY);
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (phase !== 'playing') return;
    if (isInteractiveOverlayTarget(event.target)) return;
    if (event.pointerType === 'touch') {
      event.preventDefault();
    }
    updateTargetFromClientY(event.clientY);
  };

  const onTouchMove = (event: TouchEvent): void => {
    if (phase !== 'playing') return;
    if (isInteractiveOverlayTarget(event.target)) return;
    if (event.touches.length > 0) {
      event.preventDefault();
      updateTargetFromClientY(event.touches[0].clientY);
    }
  };

  // Keyboard controls (Pause via Escape / P, Up/Down/W/S while playing)
  const onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }

    const openModal = document.querySelector<HTMLElement>('.check-modal:not([hidden])');
    if (openModal) return;

    const key = event.key;

    if (key === 'Escape' || key === 'p' || key === 'P' || key === 'з' || key === 'З') {
      if (phase === 'playing') {
        event.preventDefault();
        pauseFlight();
        return;
      }
      if (phase === 'paused') {
        event.preventDefault();
        resumeFlight();
        return;
      }
    }

    if (phase !== 'playing') return;

    if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === 'ц' || key === 'Ц') {
      if (key === 'ArrowUp') event.preventDefault();
      keyUpHeld = true;
    } else if (
      key === 'ArrowDown' ||
      key === 's' ||
      key === 'S' ||
      key === 'ы' ||
      key === 'Ы'
    ) {
      if (key === 'ArrowDown') event.preventDefault();
      keyDownHeld = true;
    } else if (key === ' ') {
      event.preventDefault();
    }
  };

  const onKeyUp = (event: KeyboardEvent): void => {
    const key = event.key;
    if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === 'ц' || key === 'Ц') {
      keyUpHeld = false;
    } else if (
      key === 'ArrowDown' ||
      key === 's' ||
      key === 'S' ||
      key === 'ы' ||
      key === 'Ы'
    ) {
      keyDownHeld = false;
    }
  };

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      stopReadyLoop();
      if (phase === 'playing') {
        pauseFlight();
      } else {
        document.documentElement.classList.remove('gp-game-playing');
      }
    } else if (phase === 'ready' && readyInViewport && readyHasEntered) {
      startReadyLoop();
    }
  };

  // Bindings
  startBtn?.addEventListener('click', startFlight);
  instantBtn?.addEventListener('click', runInstantReducedMotionDemo);
  pauseBtn?.addEventListener('click', () => {
    if (phase === 'playing') pauseFlight();
    else if (phase === 'paused') resumeFlight();
  });
  stopBtn?.addEventListener('click', () => resetToReady(false));
  resumeBtn?.addEventListener('click', resumeFlight);
  stopFromPauseBtn?.addEventListener('click', () => resetToReady(false));
  replayBtn?.addEventListener('click', startFlight);

  rootEl.addEventListener('pointermove', onPointerMove);
  rootEl.addEventListener('pointerdown', onPointerDown);
  rootEl.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onPassiveScroll = (): void => {
    if (phase === 'playing') {
      cachedRootTop = rootEl.getBoundingClientRect().top;
    }
  };
  const onScrollLock = (event: Event): void => {
    const custom = event as CustomEvent<{ locked?: boolean }>;
    modalLocked = Boolean(custom.detail?.locked);
    if (modalLocked) {
      stopReadyLoop();
      if (phase === 'playing') pauseFlight();
    } else if (phase === 'ready' && readyInViewport && readyHasEntered) {
      startReadyLoop();
    }
  };
  window.addEventListener('scroll', onPassiveScroll, { passive: true });
  window.addEventListener('gp:scroll-lock', onScrollLock);

  const resizeObserver = new ResizeObserver(() => {
    resizeCanvas();
  });
  resizeObserver.observe(rootEl);
  if (readyInnerEl) {
    resizeObserver.observe(readyInnerEl);
  }

  // Lazy-preload game sprites when user scrolls within 600px of #flight-board
  const preloadObserver = new IntersectionObserver(
    (entries) => {
      if (entries[0]?.isIntersecting) {
        ensureGameAssetsLoaded();
        preloadObserver.disconnect();
      }
    },
    { rootMargin: '600px 0px', threshold: 0.01 },
  );
  preloadObserver.observe(rootEl);

  // Pause ready hover rAF (and active flight) whenever Block 3 is scrolled completely off-screen
  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      readyInViewport = entry.isIntersecting;
      if (readyInViewport) {
        ensureGameAssetsLoaded();
        if (phase === 'ready' && readyHasEntered) {
          startReadyLoop();
        }
      } else {
        stopReadyLoop();
        if (phase === 'playing') {
          pauseFlight();
        }
      }
    },
    { threshold: 0.02 },
  );
  intersectionObserver.observe(rootEl);

  // Scroll-synced left-edge fly-in + guaranteed off-screen rAF pause even on instant programmatic scrollTo
  const arrivalTrigger = ScrollTrigger.create({
    trigger: rootEl,
    start: 'top 76%',
    end: 'bottom top',
    onEnter: () => triggerReadyArrival(),
    onEnterBack: () => {
      readyInViewport = true;
      if (phase === 'ready' && readyHasEntered) {
        startReadyLoop();
      }
    },
    onLeave: () => {
      readyInViewport = false;
      stopReadyLoop();
      if (phase === 'playing') {
        pauseFlight();
      }
    },
  });

  // Silently re-arm left-edge fly-in only once Block 3 is fully below the viewport
  const rearmTrigger = ScrollTrigger.create({
    trigger: rootEl,
    start: 'top bottom',
    onLeaveBack: () => {
      if (phase === 'ready' && !prefersReducedMotion()) {
        stopReadyLoop();
        readyHasEntered = false;
        readyArrivalActive = false;
        readyArrivalElapsed = 0;
        readyArrivalProgress = 0;
        drawReadyScene();
      }
    },
  });

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (event: MediaQueryListEvent): void => {
    if (event.matches) {
      stopReadyLoop();
      readyHasEntered = true;
      readyArrivalActive = false;
      readyArrivalProgress = 1;
      readyRightClusterRevealed = true;
      if (phase === 'ready') {
        drawReadyScene();
      }
    } else if (phase === 'ready' && readyInViewport && readyHasEntered) {
      void preloadHippoRigAssets();
      startReadyLoop();
    } else {
      void preloadHippoRigAssets();
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  resetToReady(true);

  // Handle page reload already scrolled into or past Block 3
  const initialRect = rootEl.getBoundingClientRect();
  if (initialRect.bottom <= 0) {
    readyHasEntered = true;
    readyArrivalProgress = 1;
    readyRightClusterRevealed = true;
    drawReadyScene();
  } else if (initialRect.top <= window.innerHeight * 0.76) {
    triggerReadyArrival();
  }

  return () => {
    document.documentElement.classList.remove('gp-game-playing');
    stopReadyLoop();
    unsubHippoRig();
    if (rafId) window.cancelAnimationFrame(rafId);
    arrivalTrigger.kill();
    rearmTrigger.kill();
    preloadObserver.disconnect();
    intersectionObserver.disconnect();
    resizeObserver.disconnect();
    window.removeEventListener('scroll', onPassiveScroll);
    window.removeEventListener('gp:scroll-lock', onScrollLock);
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    rootEl.removeEventListener('pointermove', onPointerMove);
    rootEl.removeEventListener('pointerdown', onPointerDown);
    rootEl.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
