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
  photoKey: 'sochi' | 'comfort' | 'mass';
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
    photoKey: 'sochi',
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
    photoKey: 'comfort',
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
    photoKey: 'mass',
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
}

type CollectibleKind = 'spoon' | 'pouch' | 'jar' | 'porridge' | 'meal' | 'ticket';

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

interface StormCloud {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speed: number;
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
  spoon: HTMLImageElement | null;
  pouch: HTMLImageElement | null;
  jar: HTMLImageElement | null;
  porridge: HTMLImageElement | null;
  meal: HTMLImageElement | null;
  ticket: HTMLImageElement | null;
  cloud: HTMLImageElement | null;
  sochi: HTMLImageElement | null;
  comfort: HTMLImageElement | null;
  mass: HTMLImageElement | null;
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

function drawCircularCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  cx: number,
  cy: number,
  radius: number,
  fallbackColor: string,
): void {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (isImageReady(img)) {
    const diameter = radius * 2;
    const scale = Math.max(diameter / img.naturalWidth, diameter / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    ctx.drawImage(img, cx - drawW * 0.5, cy - drawH * 0.5, drawW, drawH);
  } else {
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  ctx.restore();
}

function drawCloudDestinationPortal(
  ctx: CanvasRenderingContext2D,
  gate: AerialGate,
  assets: LoadedAssets,
  isHoveredLane: boolean,
): void {
  if (gate.fade <= 0.01) return;

  const { route, x, y, width: gw, height: gh } = gate;
  const theme =
    route.theme === 'gold'
      ? {
          ring: '#FF9900',
          glow: 'rgba(255, 196, 0, 0.34)',
          border: 'rgba(255, 153, 0, 0.55)',
          title: '#002D72',
          pillBg: 'rgba(255, 153, 0, 0.16)',
          pillText: '#9A4D00',
          fallback: '#FFE9A3',
        }
      : route.theme === 'green'
        ? {
            ring: '#64A70B',
            glow: 'rgba(100, 167, 11, 0.32)',
            border: 'rgba(100, 167, 11, 0.62)',
            title: '#046A38',
            pillBg: 'rgba(100, 167, 11, 0.16)',
            pillText: '#046A38',
            fallback: '#D9F2B4',
          }
        : {
            ring: '#62A8E5',
            glow: 'rgba(98, 168, 229, 0.34)',
            border: 'rgba(98, 168, 229, 0.58)',
            title: '#002D72',
            pillBg: 'rgba(98, 168, 229, 0.18)',
            pillText: '#0B4B8A',
            fallback: '#CFE8FF',
          };

  const capsuleX = x - gw * 0.5;
  const capsuleY = y - gh * 0.5;
  const capsuleR = gh * 0.5;
  const medallionR = Math.min(32, gh * 0.39);
  const medallionCx = capsuleX + 12 + medallionR;
  const medallionCy = y;
  const photoImg = assets[route.photoKey];

  ctx.save();
  ctx.globalAlpha = gate.fade;

  // Subtle luminous outer aura when pilot aligns vertically with this lane
  if (isHoveredLane || gate.state === 'chosen') {
    ctx.save();
    ctx.shadowColor = theme.glow;
    ctx.shadowBlur = 32;
    drawRoundedRectPath(ctx, capsuleX - 3, capsuleY - 3, gw + 6, gh + 6, capsuleR + 3);
    ctx.fillStyle = theme.glow;
    ctx.fill();
    ctx.restore();
  }

  // Sleek floating white-glass airline route capsule
  ctx.save();
  ctx.shadowColor = isHoveredLane ? theme.glow : 'rgba(0, 45, 114, 0.16)';
  ctx.shadowBlur = isHoveredLane ? 26 : 20;
  ctx.shadowOffsetY = 10;

  const glassGrad = ctx.createLinearGradient(capsuleX, capsuleY, capsuleX, capsuleY + gh);
  glassGrad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  glassGrad.addColorStop(1, 'rgba(246, 251, 255, 0.91)');

  drawRoundedRectPath(ctx, capsuleX, capsuleY, gw, gh, capsuleR);
  ctx.fillStyle = glassGrad;
  ctx.fill();

  ctx.lineWidth = isHoveredLane ? 2.6 : 1.8;
  ctx.strokeStyle = isHoveredLane ? theme.ring : theme.border;
  ctx.stroke();
  ctx.restore();

  // Left: Crisp 64px circular real-3D photo medallion
  drawCircularCoverImage(ctx, photoImg, medallionCx, medallionCy, medallionR, theme.fallback);

  // Medallion crisp color-coded outer ring + soft white inner highlight
  ctx.save();
  ctx.beginPath();
  ctx.arc(medallionCx, medallionCy, medallionR, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = theme.ring;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(medallionCx, medallionCy, medallionR - 2.2, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.stroke();
  ctx.restore();

  // Right: Clean left-aligned airline destination typography + badge
  const textX = medallionCx + medallionR + 13;
  const maxTextW = capsuleX + gw - textX - 18;
  const titleFontSize = gw < 268 ? 14 : 15.5;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${titleFontSize}px Manrope, sans-serif`;
  ctx.fillStyle = theme.title;
  ctx.fillText(route.gateTitle, textX, y - 11, maxTextW);

  ctx.font = '800 11.5px Manrope, sans-serif';
  const subTextW = ctx.measureText(route.gateSubtitle).width;
  const badgeW = Math.min(maxTextW, subTextW + 16);
  const badgeH = 22;

  drawRoundedRectPath(ctx, textX, y + 3, badgeW, badgeH, 11);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();

  ctx.fillStyle = theme.pillText;
  ctx.fillText(route.gateSubtitle, textX + 8, y + 14.5, badgeW - 12);
  ctx.restore();

  ctx.restore();
}

function drawStormCloudSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  width: number,
  height: number,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);

  const rx = width * 0.5;
  const ry = height * 0.5;

  ctx.save();
  ctx.shadowColor = 'rgba(18, 36, 68, 0.24)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  ctx.beginPath();
  ctx.arc(-rx * 0.52, ry * 0.08, ry * 0.52, Math.PI * 0.5, Math.PI * 1.48);
  ctx.arc(-rx * 0.22, -ry * 0.26, ry * 0.62, Math.PI * 1.05, Math.PI * 1.88);
  ctx.arc(rx * 0.22, -ry * 0.22, ry * 0.56, Math.PI * 1.15, Math.PI * 1.95);
  ctx.arc(rx * 0.54, ry * 0.08, ry * 0.48, Math.PI * 1.45, Math.PI * 0.5);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, -ry * 0.9, 0, ry * 0.72);
  bodyGrad.addColorStop(0, '#5376AB');
  bodyGrad.addColorStop(0.45, '#3B5B8E');
  bodyGrad.addColorStop(1, '#27406D');
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.beginPath();
  ctx.arc(-rx * 0.22, -ry * 0.26, ry * 0.57, Math.PI * 1.18, Math.PI * 1.78);
  ctx.strokeStyle = 'rgba(220, 238, 255, 0.52)';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(rx * 0.22, -ry * 0.22, ry * 0.51, Math.PI * 1.25, Math.PI * 1.82);
  ctx.strokeStyle = 'rgba(220, 238, 255, 0.42)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.stroke();

  const innerShade = ctx.createRadialGradient(
    -rx * 0.08,
    ry * 0.22,
    ry * 0.1,
    0,
    ry * 0.22,
    rx * 0.72,
  );
  innerShade.addColorStop(0, 'rgba(20, 38, 72, 0.24)');
  innerShade.addColorStop(1, 'rgba(20, 38, 72, 0)');
  ctx.fillStyle = innerShade;
  ctx.beginPath();
  ctx.ellipse(0, ry * 0.16, rx * 0.72, ry * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(rx * 0.02, ry * 0.44);
  ctx.beginPath();
  ctx.moveTo(4, -8);
  ctx.lineTo(-6, 5);
  ctx.lineTo(1, 5);
  ctx.lineTo(-3, 18);
  ctx.lineTo(10, 2);
  ctx.lineTo(3, 2);
  ctx.closePath();

  ctx.shadowColor = 'rgba(255, 196, 0, 0.45)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#FFE600';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#FF9900';
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawWarningBadge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  progress: number,
): void {
  const pulse = 0.78 + 0.22 * Math.sin(progress * Math.PI * 4);
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.88 * pulse;

  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(43, 70, 119, 0.86)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#FFE600';
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(2, -7);
  ctx.lineTo(-4, 1);
  ctx.lineTo(0.5, 1);
  ctx.lineTo(-2, 7.5);
  ctx.lineTo(5, -0.5);
  ctx.lineTo(1, -0.5);
  ctx.closePath();
  ctx.fillStyle = '#FFE600';
  ctx.fill();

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
  const gatePromptEl = rootEl.querySelector<HTMLElement>('[data-arcade-gate-prompt]');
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
  const finishStatsEl = rootEl.querySelector<HTMLElement>('[data-arcade-finish-stats]');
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
  let stormClouds: StormCloud[] = [];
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
  let lastCollectibleLane = -1;

  // Preload real 3D PNG & photo assets via data-asset-* attributes
  const handleAssetLoaded = (): void => {
    if (phase === 'ready') {
      drawReadyScene();
    } else if (phase === 'paused') {
      render();
    } else if (phase === 'landed') {
      drawLandedBackdrop();
    }
  };

  const assets: LoadedAssets = {
    plane: loadImage(rootEl.dataset.assetPlane, handleAssetLoaded),
    spoon: loadImage(rootEl.dataset.assetSpoon, handleAssetLoaded),
    pouch: loadImage(rootEl.dataset.assetPouch, handleAssetLoaded),
    jar: loadImage(rootEl.dataset.assetJar, handleAssetLoaded),
    porridge: loadImage(rootEl.dataset.assetPorridge, handleAssetLoaded),
    meal: loadImage(rootEl.dataset.assetMeal, handleAssetLoaded),
    ticket: loadImage(rootEl.dataset.assetTicket, handleAssetLoaded),
    cloud: loadImage(rootEl.dataset.assetCloud, handleAssetLoaded),
    sochi: loadImage(rootEl.dataset.assetSochi, handleAssetLoaded),
    comfort: loadImage(rootEl.dataset.assetComfort, handleAssetLoaded),
    mass: loadImage(rootEl.dataset.assetMass, handleAssetLoaded),
  };

  function getStageBounds(): { left: number; right: number; width: number } {
    const stageW = Math.min(Math.max(width - 48, 320), 1200);
    const left = (width - stageW) * 0.5;
    return { left, right: left + stageW, width: stageW };
  }

  function getReadyHippoX(): number {
    const stage = getStageBounds();
    return width >= 900
      ? stage.left + clamp(stage.width * 0.115, 86, 150)
      : clamp(width * 0.15, 76, 128);
  }

  function getPlayHippoX(): number {
    return clamp(width * 0.125, 92, 195);
  }

  function getPlayableVerticalBounds(): { minY: number; maxY: number } {
    // Keep clear of top HUD (below navbar) and lower horizon edge
    const minY = Math.max(158, height * 0.23);
    const maxY = Math.min(height - 76, height * 0.87);
    return { minY, maxY: Math.max(minY + 180, maxY) };
  }

  function getGateLaneY(laneIndex: 0 | 1 | 2): number {
    const { minY, maxY } = getPlayableVerticalBounds();
    const laneH = (maxY - minY) / 3;
    return minY + (laneIndex + 0.5) * laneH;
  }

  function getReadyPlaneWidth(): number {
    return clamp(width * 0.145, 140, 192);
  }

  function getPlayPlaneWidth(): number {
    return clamp(width * 0.118, 122, 156);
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
        y: height * 0.86,
        width: 310,
        speedFactor: 0.44,
        alpha: 0.5,
        layer: 'near',
        flip: true,
      },
      {
        x: width * 0.78,
        y: height * 0.84,
        width: 330,
        speedFactor: 0.5,
        alpha: 0.52,
        layer: 'near',
        flip: false,
      },
    ];
  }

  function resizeCanvas(): void {
    const rect = rootEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const prevW = width || rect.width;
    const prevH = height || rect.height;
    width = rect.width;
    height = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas!.width = Math.round(width * dpr);
    canvas!.height = Math.round(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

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

  function syncHud(): void {
    if (milesHudEl) {
      milesHudEl.textContent = `+${miles}`;
    }

    if (multiplierBadgeEl) {
      multiplierBadgeEl.hidden = !(routeLocked && selectedRoute.multiplier === 2);
    }

    if (routeHudEl) {
      routeHudEl.textContent = routeLocked
        ? selectedRoute.hudLabel
        : 'Выбор маршрута…';
    }

    const remaining = Math.max(0, Math.ceil(FLIGHT_DURATION_SEC - elapsedSec));
    if (timerHudEl) {
      timerHudEl.textContent = `${remaining} сек`;
    }

    const ratio = clamp(elapsedSec / FLIGHT_DURATION_SEC, 0, 1);
    const pct = (ratio * 100).toFixed(1);
    if (progressBarEl) {
      progressBarEl.style.width = `${pct}%`;
    }
    if (progressPlaneEl) {
      progressPlaneEl.style.left = `${pct}%`;
    }

    shieldIcons.forEach((icon, idx) => {
      const intact = idx < shields;
      icon.classList.toggle('is-lost', !intact);
    });
  }

  function pulseMilesHud(): void {
    if (!milesPillEl) return;
    milesPillEl.classList.remove('is-popped');
    void milesPillEl.offsetWidth;
    milesPillEl.classList.add('is-popped');
  }

  function drawSkyAtmosphere(): void {
    // Transparent canvas over .sky-canvas — ZERO opaque background fill or horizontal seam!
    // Soft luminous radial sunlit mist in the center so gameplay & typography pop gently
    const sunX = width * 0.5;
    const sunY = height * 0.48;
    const sunRadius = Math.min(width * 0.48, height * 0.52);
    const sunGrad = ctx!.createRadialGradient(sunX, sunY, 16, sunX, sunY, sunRadius);
    sunGrad.addColorStop(0, 'rgba(255, 251, 238, 0.42)');
    sunGrad.addColorStop(0.52, 'rgba(255, 249, 228, 0.16)');
    sunGrad.addColorStop(1, 'rgba(255, 249, 228, 0)');
    ctx!.fillStyle = sunGrad;
    ctx!.fillRect(0, 0, width, height);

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

    ctx!.shadowColor = 'rgba(0, 45, 114, 0.18)';
    ctx!.shadowBlur = 22;
    ctx!.shadowOffsetY = 12;

    if (isImageReady(assets.plane)) {
      ctx!.drawImage(assets.plane, -w * 0.5, -h * 0.5, w, h);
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
        return { img: assets.ticket, targetW: 78, fallbackRatio: 0.6, points: 25, speed: 325, rotation: -0.06 };
      case 'pouch':
        return { img: assets.pouch, targetW: 46, fallbackRatio: 1.81, points: 10, speed: 295, rotation: 0.08 };
      case 'jar':
        return { img: assets.jar, targetW: 58, fallbackRatio: 1.18, points: 15, speed: 300, rotation: -0.06 };
      case 'porridge':
        return { img: assets.porridge, targetW: 54, fallbackRatio: 1.29, points: 15, speed: 298, rotation: 0.07 };
      case 'meal':
        return { img: assets.meal, targetW: 62, fallbackRatio: 1.0, points: 15, speed: 296, rotation: -0.05 };
      case 'spoon':
      default:
        return { img: assets.spoon, targetW: 62, fallbackRatio: 0.92, points: 10, speed: 292, rotation: -0.1 };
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
    const aura = ctx!.createRadialGradient(0, 0, 4, 0, 0, auraRadius);
    if (kind === 'ticket') {
      aura.addColorStop(0, 'rgba(255, 230, 0, 0.46)');
      aura.addColorStop(0.58, 'rgba(255, 184, 0, 0.18)');
      aura.addColorStop(1, 'rgba(255, 230, 0, 0)');
    } else {
      aura.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
      aura.addColorStop(0.55, 'rgba(143, 196, 82, 0.2)');
      aura.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx!.fillStyle = aura;
    ctx!.beginPath();
    ctx!.arc(0, 0, auraRadius, 0, Math.PI * 2);
    ctx!.fill();

    ctx!.rotate(rotation);
    ctx!.shadowColor =
      kind === 'ticket' ? 'rgba(217, 119, 6, 0.25)' : 'rgba(0, 45, 114, 0.16)';
    ctx!.shadowBlur = 14;
    ctx!.shadowOffsetY = 6;

    if (isImageReady(img)) {
      ctx!.drawImage(img, -w * 0.5, -h * 0.5, w, h);
    } else {
      ctx!.fillStyle = kind === 'ticket' ? '#FFE600' : '#64A70B';
      ctx!.beginPath();
      ctx!.arc(0, 0, w * 0.34, 0, Math.PI * 2);
      ctx!.fill();
    }

    ctx!.restore();
  }

  function drawStaticTrailHint(x: number, y: number): void {
    ctx!.save();
    ctx!.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx!.lineWidth = 3;
    ctx!.lineCap = 'round';
    ctx!.setLineDash([7, 9]);
    ctx!.beginPath();
    ctx!.moveTo(Math.max(12, x - 155), y + 24);
    ctx!.quadraticCurveTo(x - 100, y + 8, x - 64, y + 8);
    ctx!.stroke();
    ctx!.restore();
  }

  function drawReadyScene(): void {
    // 100% transparent clear so unified .sky-canvas shines seamlessly underneath
    ctx!.clearRect(0, 0, width, height);
    drawSkyAtmosphere();

    drawBgCloudLayer('near');

    const stage = getStageBounds();

    // Balanced right-side product cluster aligned cleanly INSIDE the 1200px container
    if (width >= 820) {
      drawCollectibleSprite('spoon', stage.right - stage.width * 0.145, height * 0.34, 62, -0.14, 0.96);
      drawCollectibleSprite('pouch', stage.right - stage.width * 0.08, height * 0.49, 48, 0.1, 0.96);
      drawCollectibleSprite('jar', stage.right - stage.width * 0.14, height * 0.63, 56, -0.07, 0.94);
    }

    // Charismatic Hippo Pilot aligned cleanly INSIDE the left edge of the 1200px container
    const hippoX = getReadyHippoX();
    const hippoY = width >= 900 ? height * 0.49 : height * 0.2;
    if (width >= 760) {
      drawStaticTrailHint(hippoX, hippoY);
      drawPlayer(hippoX, hippoY, -5, 1, getReadyPlaneWidth());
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

  function spawnOpeningCloudPortals(): void {
    const { minY, maxY } = getPlayableVerticalBounds();
    const laneH = (maxY - minY) / 3;
    const gateW = clamp(width * 0.22, 250, 312);
    const gateH = clamp(laneH * 0.74, 78, 88);
    const startX = width + gateW * 0.52;
    const travelDistance = startX - getPlayHippoX();
    const speed = travelDistance / GATE_TRAVEL_SEC;

    aerialGates = SKY_ARCADE_ROUTES.map((route) => ({
      route,
      x: startX,
      y: getGateLaneY(route.laneIndex),
      width: gateW,
      height: gateH,
      speed,
      state: 'incoming',
      fade: 1,
    }));
  }

  function lockRouteFromGate(chosen: AerialGate): void {
    if (routeLocked) return;

    routeLocked = true;
    gatePhaseActive = false;
    selectedRoute = chosen.route;

    if (gatePromptEl) {
      gatePromptEl.hidden = true;
    }

    for (const g of aerialGates) {
      g.state = g === chosen ? 'chosen' : 'dismissed';
    }

    const burstX = playerX + 28;
    const burstY = playerY;
    const palette =
      chosen.route.theme === 'gold'
        ? ['#FFE600', '#FF9900', '#FFFFFF']
        : chosen.route.theme === 'green'
          ? ['#64A70B', '#99C221', '#FFE600', '#FFFFFF']
          : ['#62A8E5', '#BEE3FC', '#FFFFFF', '#FFE600'];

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
      color: chosen.route.theme === 'green' ? '#64A70B' : '#FF9900',
    });

    activeBanner = {
      text: `Курс выбран: ${chosen.route.bannerLabel}!`,
      subtext:
        chosen.route.multiplier === 2
          ? 'Ложечки +20 · Билеты +50 Гипомиль'
          : 'Ловите крылатые ложечки и облетайте тучки',
      accent:
        chosen.route.theme === 'green'
          ? '#64A70B'
          : chosen.route.theme === 'gold'
            ? '#FF9900'
            : '#002D72',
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
      const blockedByStorm = stormClouds.some(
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

    const roll = Math.random();
    const kind: CollectibleKind =
      roll < 0.15
        ? 'ticket'
        : roll < 0.35
          ? 'spoon'
          : roll < 0.53
            ? 'pouch'
            : roll < 0.7
              ? 'jar'
              : roll < 0.85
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

  function spawnStormCloud(pace: number): void {
    const { minY, maxY } = getPlayableVerticalBounds();
    const lanes = 4;
    const laneH = (maxY - minY) / lanes;

    const nearbyStorms = stormClouds.filter((s) => s.x > width - 240);
    if (nearbyStorms.length >= 3) {
      return;
    }

    const occupiedLanes = new Set<number>();
    nearbyStorms.forEach((s) => {
      const approxLane = clamp(Math.floor((s.y - minY) / laneH), 0, lanes - 1);
      occupiedLanes.add(approxLane);
    });

    const available: number[] = [];
    for (let i = 0; i < lanes; i++) {
      if (!occupiedLanes.has(i)) available.push(i);
    }
    // Always keep at least 1 clean escape lane open
    if (available.length <= 1) {
      return;
    }

    const preferred =
      available.length > 1
        ? available.filter((l) => l !== lastStormLane)
        : available;
    const lane = preferred[Math.floor(Math.random() * preferred.length)];
    lastStormLane = lane;

    const cloudW = clamp(width * 0.095, 92, 120);
    const cloudH = cloudW * 0.6;
    const y = clamp(
      minY + (lane + 0.5) * laneH + (Math.random() - 0.5) * (laneH * 0.16),
      minY + 18,
      maxY - 22,
    );

    const speedScale = clamp(width / 1180, 0.85, 1.25);

    stormClouds.push({
      id: nextEntityId++,
      x: width + cloudW * 0.62,
      y,
      width: cloudW,
      height: cloudH,
      speed: 385 * pace * speedScale,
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
        ? ['#FFE600', '#FF9900', '#FFFFFF', '#99C221']
        : ['#64A70B', '#99C221', '#FFE600', '#FFFFFF'];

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

  function spawnCloudBumpPuffs(x: number, y: number): void {
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.35;
      const speed = 55 + Math.random() * 60;
      puffs.push({
        x,
        y,
        vx: Math.cos(angle) * speed - 30,
        vy: Math.sin(angle) * speed,
        radius: 7 + Math.random() * 6,
        alpha: 0.78,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.16,
        color: i % 2 === 0 ? '#C7DDF5' : '#FFFFFF',
      });
    }
  }

  function finishFlight(earlyLanding: boolean): void {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    phase = 'landed';
    rootEl.dataset.arcadeState = 'landed';
    keyUpHeld = false;
    keyDownHeld = false;
    pointerControlActive = false;

    if (hudEl) hudEl.hidden = true;
    if (gatePromptEl) gatePromptEl.hidden = true;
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
    if (finishStatsEl) {
      const multNote = selectedRoute.multiplier === 2 ? ' · Бонус ×2' : '';
      finishStatsEl.textContent = `Поймано ложечек: ${spoonsCaught} · Билетов: ${ticketsCaught}${multNote}`;
    }
    if (finishNoteEl) {
      finishNoteEl.textContent = earlyLanding
        ? `Грозовые тучки позади — загрузите чек Gipopo, чтобы сохранить мили и участвовать в розыгрыше «${selectedRoute.prizeName}»`
        : `Загрузите чек Gipopo, чтобы сохранить мили и участвовать в розыгрыше «${selectedRoute.prizeName}»`;
    }
  }

  function resetToReady(): void {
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
    stormClouds = [];
    puffs = [];
    sparkles = [];
    rings = [];
    floatingScores = [];
    activeBanner = null;

    playerX = phase === 'ready' ? getReadyHippoX() : getPlayHippoX();
    playerY = height * 0.5;
    targetY = playerY;
    playerVy = 0;
    playerPitch = 0;
    playerVisualWidth = getReadyPlaneWidth();

    buildBackgroundClouds();
    syncHud();

    if (hudEl) hudEl.hidden = true;
    if (gatePromptEl) gatePromptEl.hidden = true;
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (finishOverlay) finishOverlay.hidden = true;
    if (readyOverlay) readyOverlay.hidden = false;

    drawReadyScene();
  }

  function pauseFlight(): void {
    if (phase !== 'playing') return;

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    phase = 'paused';
    rootEl.dataset.arcadeState = 'paused';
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
    if (pauseOverlay) pauseOverlay.hidden = true;

    lastTs = performance.now();
    rafId = window.requestAnimationFrame(loop);
  }

  function startFlight(): void {
    if (phase === 'playing') return;

    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }

    phase = 'playing';
    rootEl.dataset.arcadeState = 'playing';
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
    stormClouds = [];
    puffs = [];
    sparkles = [];
    rings = [];
    floatingScores = [];
    activeBanner = null;

    const { minY, maxY } = getPlayableVerticalBounds();
    // Start at the exact ready-screen position so takeoff smoothly pulls back left onto full-screen lane!
    playerX = getReadyHippoX();
    playerY = width >= 900 ? height * 0.49 : (minY + maxY) * 0.5;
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
    if (gatePromptEl) gatePromptEl.hidden = false;

    spawnOpeningCloudPortals();

    syncHud();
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
      let gateCrossedPlane = false;
      for (const g of aerialGates) {
        g.x -= g.speed * dt;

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

      aerialGates = aerialGates.filter((g) => g.fade > 0.01 && g.x > -g.width);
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
        spawnStormCloud(pace);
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
    collectibles = collectibles.filter((c) => !c.collected && c.x > -c.width);

    // Storm clouds
    let earlyLandingTriggered = false;
    for (const cloud of stormClouds) {
      if (cloud.warnRemaining > 0) {
        cloud.warnRemaining = Math.max(0, cloud.warnRemaining - dt);
        continue;
      }

      cloud.x -= cloud.speed * dt;

      if (!cloud.hit && invulnRemaining <= 0) {
        const dx = Math.abs(cloud.x - playerX);
        const dy = Math.abs(cloud.y - playerY);
        const cloudHalfW = cloud.width * 0.34;
        const cloudHalfH = cloud.height * 0.34;
        if (dx < playerHalfW + cloudHalfW && dy < playerHalfH + cloudHalfH) {
          cloud.hit = true;
          shields = Math.max(0, shields - 1);
          invulnRemaining = INVULN_DURATION_SEC;
          shakeRemaining = SHAKE_DURATION_SEC;
          spawnCloudBumpPuffs((playerX + cloud.x) * 0.5, (playerY + cloud.y) * 0.5);
          if (shields <= 0) {
            earlyLandingTriggered = true;
          }
        }
      }
    }
    stormClouds = stormClouds.filter((s) => s.x > -s.width);

    // Particles
    for (const p of puffs) {
      p.life += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.radius += dt * 11;
    }
    puffs = puffs.filter((p) => p.life < p.maxLife);

    for (const s of sparkles) {
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= Math.pow(0.22, dt);
      s.vy *= Math.pow(0.22, dt);
    }
    sparkles = sparkles.filter((s) => s.life < s.maxLife);

    for (const r of rings) {
      r.life += dt;
      const t = r.life / r.maxLife;
      r.radius = 14 + (r.maxRadius - 14) * (1 - Math.pow(1 - t, 3));
    }
    rings = rings.filter((r) => r.life < r.maxLife);

    for (const f of floatingScores) {
      f.life += dt;
      f.y += f.vy * dt;
      f.vy *= Math.pow(0.35, dt);
    }
    floatingScores = floatingScores.filter((f) => f.life < f.maxLife);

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

    // Cloud Destination Portals (Phase 1 — real 3D photo medallions + cloud_cluster.png!)
    if (aerialGates.length > 0) {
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
      for (const g of aerialGates) {
        drawCloudDestinationPortal(ctx!, g, assets, g === closestGate);
      }
    }

    // Collectibles
    for (const item of collectibles) {
      drawCollectibleSprite(item.kind, item.x, item.y, item.width, item.rotation);
    }

    // Storm clouds & right-edge warnings
    for (const cloud of stormClouds) {
      if (cloud.warnRemaining > 0) {
        const progress = 1 - cloud.warnRemaining / WARNING_DURATION_SEC;
        drawWarningBadge(ctx!, width - 30, cloud.y, progress);
      } else {
        drawStormCloudSprite(
          ctx!,
          cloud.x,
          cloud.y,
          cloud.width,
          cloud.height,
          cloud.hit ? 0.65 : 1,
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
      ctx!.font = '800 18px Manrope, sans-serif';
      const titleW = ctx!.measureText(activeBanner.text).width;
      ctx!.font = '700 13px Manrope, sans-serif';
      const subW = ctx!.measureText(activeBanner.subtext).width;
      const pillW = Math.min(width - 40, Math.max(titleW, subW) + 48);
      const pillH = 62;

      ctx!.shadowColor = 'rgba(0, 45, 114, 0.16)';
      ctx!.shadowBlur = 22;
      ctx!.shadowOffsetY = 8;
      drawRoundedRectPath(ctx!, bx - pillW * 0.5, by - pillH * 0.5, pillW, pillH, 24);
      ctx!.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx!.fill();
      ctx!.lineWidth = 2;
      ctx!.strokeStyle = activeBanner.accent;
      ctx!.stroke();

      ctx!.shadowColor = 'transparent';
      ctx!.shadowBlur = 0;
      ctx!.shadowOffsetX = 0;
      ctx!.shadowOffsetY = 0;
      ctx!.textAlign = 'center';
      ctx!.textBaseline = 'middle';
      ctx!.font = '800 17px Manrope, sans-serif';
      ctx!.fillStyle = '#002D72';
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
    const rect = rootEl.getBoundingClientRect();
    const { minY, maxY } = getPlayableVerticalBounds();
    targetY = clamp(clientY - rect.top, minY, maxY);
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
    if (document.hidden && phase === 'playing') {
      pauseFlight();
    }
  };

  // Bindings
  startBtn?.addEventListener('click', startFlight);
  instantBtn?.addEventListener('click', runInstantReducedMotionDemo);
  pauseBtn?.addEventListener('click', () => {
    if (phase === 'playing') pauseFlight();
    else if (phase === 'paused') resumeFlight();
  });
  stopBtn?.addEventListener('click', resetToReady);
  resumeBtn?.addEventListener('click', resumeFlight);
  stopFromPauseBtn?.addEventListener('click', resetToReady);
  replayBtn?.addEventListener('click', startFlight);

  rootEl.addEventListener('pointermove', onPointerMove);
  rootEl.addEventListener('pointerdown', onPointerDown);
  rootEl.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  document.addEventListener('visibilitychange', onVisibilityChange);

  const resizeObserver = new ResizeObserver(() => {
    resizeCanvas();
  });
  resizeObserver.observe(rootEl);

  resizeCanvas();
  resetToReady();

  return () => {
    if (rafId) window.cancelAnimationFrame(rafId);
    resizeObserver.disconnect();
    rootEl.removeEventListener('pointermove', onPointerMove);
    rootEl.removeEventListener('pointerdown', onPointerDown);
    rootEl.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
