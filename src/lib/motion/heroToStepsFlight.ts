import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MOTION_EASE, prefersReducedMotion } from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

interface Point2D {
  x: number;
  y: number;
}

interface ArcSample {
  x: number;
  y: number;
  rotDeg: number;
  s: number;
  uSvg: number;
}

interface ArcTable {
  samples: ArcSample[];
  totalLength: number;
}

interface FlightGeometry {
  canvasWidth: number;
  heroPlaneWidth: number;
  routeLength: number;
  guideWidth: number;
  guideScale: number;
  entryTable: ArcTable;
  routeTable: ArcTable;
  exitTable: ArcTable;
  entryEnd: number;
  routeEnd: number;
  totalArcLength: number;
  stationCentersX: number[];
}

const DESKTOP_MIN_WIDTH = 1021;
const BEZIER_STEPS = 32;
const ROUTE_STEPS = 64;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function evalCubicBezier(
  p0: Point2D,
  c1: Point2D,
  c2: Point2D,
  p3: Point2D,
  t: number,
): { x: number; y: number; dx: number; dy: number } {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;

  const x = uuu * p0.x + 3 * uu * t * c1.x + 3 * u * tt * c2.x + ttt * p3.x;
  const y = uuu * p0.y + 3 * uu * t * c1.y + 3 * u * tt * c2.y + ttt * p3.y;

  const dx =
    3 * uu * (c1.x - p0.x) +
    6 * u * t * (c2.x - c1.x) +
    3 * tt * (p3.x - c2.x);
  const dy =
    3 * uu * (c1.y - p0.y) +
    6 * u * t * (c2.y - c1.y) +
    3 * tt * (p3.y - c2.y);

  return { x, y, dx, dy };
}

function buildBezierArcTable(
  p0: Point2D,
  c1: Point2D,
  c2: Point2D,
  p3: Point2D,
  uSvgConst: number,
  steps = BEZIER_STEPS,
): ArcTable {
  const samples: ArcSample[] = [];
  let accumS = 0;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const ev = evalCubicBezier(p0, c1, c2, p3, t);
    const rawDeg = Math.atan2(ev.dy, ev.dx) * (180 / Math.PI);
    const rotDeg = clamp(rawDeg * 0.56, -12.5, 13.5);

    if (i > 0) {
      const prev = samples[i - 1];
      accumS += Math.hypot(ev.x - prev.x, ev.y - prev.y);
    }

    samples.push({
      x: ev.x,
      y: ev.y,
      rotDeg,
      s: accumS,
      uSvg: uSvgConst,
    });
  }

  return { samples, totalLength: accumS };
}

function buildRouteArcTable(
  routePathEl: SVGPathElement,
  routeLength: number,
  svgLeft: number,
  svgTop: number,
  svgWidth: number,
  svgHeight: number,
  elevation: number,
  steps = ROUTE_STEPS,
): { table: ArcTable; startTangent: Point2D; endTangent: Point2D } {
  const scaleX = svgWidth / 1200;
  const scaleY = svgHeight / 280;
  const rawPts: Point2D[] = new Array(steps + 1);

  // Sample path ONCE per step (65 DOM calls instead of 195!) and compute tangents via finite differences
  for (let i = 0; i <= steps; i++) {
    const pt = routePathEl.getPointAtLength((i / steps) * routeLength);
    rawPts[i] = {
      x: svgLeft + pt.x * scaleX,
      y: svgTop + pt.y * scaleY - elevation,
    };
  }

  const samples: ArcSample[] = new Array(steps + 1);
  let accumS = 0;
  let startTangent: Point2D = { x: 1, y: 0 };
  let endTangent: Point2D = { x: 1, y: 0 };

  for (let i = 0; i <= steps; i++) {
    const pPrev = rawPts[Math.max(0, i - 1)];
    const pCurr = rawPts[i];
    const pNext = rawPts[Math.min(steps, i + 1)];

    const dx = pNext.x - pPrev.x;
    const dy = pNext.y - pPrev.y;
    const mag = Math.hypot(dx, dy) || 1;
    const rawDeg = Math.atan2(dy, dx) * (180 / Math.PI);
    const rotDeg = clamp(rawDeg * 0.56, -12.5, 13.5);

    if (i === 0) {
      startTangent = { x: dx / mag, y: dy / mag };
    }
    if (i === steps) {
      endTangent = { x: dx / mag, y: dy / mag };
    }

    if (i > 0) {
      const prev = samples[i - 1];
      accumS += Math.hypot(pCurr.x - prev.x, pCurr.y - prev.y);
    }

    samples[i] = { x: pCurr.x, y: pCurr.y, rotDeg, s: accumS, uSvg: i / steps };
  }

  return {
    table: { samples, totalLength: accumS },
    startTangent,
    endTangent,
  };
}

function sampleArcTable(table: ArcTable, targetS: number): ArcSample {
  const { samples, totalLength } = table;
  if (samples.length === 0) {
    return { x: 0, y: 0, rotDeg: 0, s: 0, uSvg: 0 };
  }
  if (targetS <= 0) return samples[0];
  if (targetS >= totalLength) return samples[samples.length - 1];

  let lo = 0;
  let hi = samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (samples[mid].s <= targetS) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = samples[lo];
  const b = samples[hi];
  const span = b.s - a.s;
  const frac = span > 1e-6 ? clamp((targetS - a.s) / span, 0, 1) : 0;

  return {
    x: lerp(a.x, b.x, frac),
    y: lerp(a.y, b.y, frac),
    rotDeg: lerp(a.rotDeg, b.rotDeg, frac),
    s: targetS,
    uSvg: lerp(a.uSvg, b.uSvg, frac),
  };
}

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false;
  const style = window.getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden';
}

function isHeroAndStepsVisible(): boolean {
  return Boolean(
    isElementVisible(document.querySelector('#hero')) &&
      isElementVisible(document.querySelector('.gp-steps')),
  );
}

export function initHeroToStepsFlight(): () => void {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

  let gsapCtx: gsap.Context | null = null;
  let active = false;
  let resizeTimer: number | null = null;
  let rafId: number | null = null;
  let geometry: FlightGeometry | null = null;
  let masterTrigger: ScrollTrigger | null = null;
  let routePathEl: SVGPathElement | null = null;
  let routeMaskEl: SVGPathElement | null = null;
  let currentProgress = 0;

  // Cached DOM references for the active session
  let canvasEl: HTMLElement | null = null;
  let heroEl: HTMLElement | null = null;
  let heroCenterEl: HTMLElement | null = null;
  let heroPlaneScrollEl: HTMLElement | null = null;
  let heroPlaneEl: HTMLElement | null = null;
  let stepsEl: HTMLElement | null = null;
  let trajectorySvgEl: SVGSVGElement | null = null;
  let actorEl: HTMLElement | null = null;
  let stationEls: HTMLElement[] = [];
  let stationArtEls: Array<HTMLElement | null> = [];
  let stationCloudEls: Array<HTMLElement | null> = [];
  let markerEls: SVGGElement[] = [];
  let lastRenderPhase: 'none' | 'before' | 'flying' | 'after' = 'none';
  let lastStationProx: number[] = [];
  let lastRouteDashLength = -1;

  let lastGeomKey = '';

  const measureGeometry = (force = false): FlightGeometry | null => {
    if (
      !canvasEl ||
      !heroEl ||
      !heroPlaneEl ||
      !trajectorySvgEl ||
      !routePathEl
    ) {
      return null;
    }

    const canvasRect = canvasEl.getBoundingClientRect();
    const anchorRect = (heroCenterEl ?? heroPlaneEl).getBoundingClientRect();
    const planeWidth = heroPlaneEl.offsetWidth || anchorRect.width;
    const svgRect = trajectorySvgEl.getBoundingClientRect();

    if (
      canvasRect.width < 100 ||
      planeWidth < 40 ||
      svgRect.width < 100 ||
      svgRect.height < 40
    ) {
      return null;
    }

    const geomKey = `${Math.round(canvasRect.width)}|${Math.round(planeWidth)}|${Math.round(svgRect.left - canvasRect.left)}|${Math.round(svgRect.top - canvasRect.top)}|${Math.round(svgRect.width)}|${Math.round(svgRect.height)}`;
    if (!force && geometry && geomKey === lastGeomKey) {
      return geometry;
    }
    lastGeomKey = geomKey;

    const routeLength = routePathEl.getTotalLength();
    if (!Number.isFinite(routeLength) || routeLength <= 0) {
      return null;
    }

    const svgLeft = svgRect.left - canvasRect.left;
    const svgTop = svgRect.top - canvasRect.top;

    // Guide plane size (~140-156px wide) proportional to hero plane
    const guideWidth = clamp(planeWidth * 0.43, 126, 156);
    const guideScale = guideWidth / planeWidth;
    // Glides cleanly in the sky corridor right above the 3D station objects and clear of header
    const elevation = clamp(svgRect.height * 0.29, 66, 82);

    // 1. Route segment (screen-pixel arc-length LUT along SVG wave 01 -> 02 -> 03)
    const {
      table: routeTable,
      startTangent,
      endTangent,
    } = buildRouteArcTable(
      routePathEl,
      routeLength,
      svgLeft,
      svgTop,
      svgRect.width,
      svgRect.height,
      elevation,
      ROUTE_STEPS,
    );

    const curveStart = routeTable.samples[0];
    const curveEnd = routeTable.samples[routeTable.samples.length - 1];

    // 2. Entry segment: completely off-screen left (-guideWidth * 0.65) -> curveStart (G1 tangent match)
    const entryStart: Point2D = {
      x: -guideWidth * 0.65,
      y: curveStart.y + 34,
    };
    const distEntry = Math.hypot(curveStart.x - entryStart.x, curveStart.y - entryStart.y);
    const entryC1: Point2D = {
      x: lerp(entryStart.x, curveStart.x, 0.36),
      y: entryStart.y - 4,
    };
    const entryC2: Point2D = {
      x: curveStart.x - startTangent.x * distEntry * 0.32,
      y: curveStart.y - startTangent.y * distEntry * 0.32,
    };
    const entryTable = buildBezierArcTable(
      entryStart,
      entryC1,
      entryC2,
      curveStart,
      0,
      BEZIER_STEPS,
    );

    // 3. Exit segment: curveEnd -> completely off-screen right (canvasWidth + guideWidth * 0.65)
    const exitTarget: Point2D = {
      x: canvasRect.width + guideWidth * 0.65,
      y: curveEnd.y + 42,
    };
    const distExit = Math.hypot(exitTarget.x - curveEnd.x, exitTarget.y - curveEnd.y);
    const exitC1: Point2D = {
      x: curveEnd.x + endTangent.x * distExit * 0.32,
      y: curveEnd.y + endTangent.y * distExit * 0.32,
    };
    const exitC2: Point2D = {
      x: lerp(curveEnd.x, exitTarget.x, 0.68),
      y: exitTarget.y - 12,
    };
    const exitTable = buildBezierArcTable(
      curveEnd,
      exitC1,
      exitC2,
      exitTarget,
      1,
      BEZIER_STEPS,
    );

    const totalArcLength =
      entryTable.totalLength + routeTable.totalLength + exitTable.totalLength;
    if (totalArcLength <= 1) {
      return null;
    }

    const entryEnd = entryTable.totalLength / totalArcLength;
    const routeEnd = (entryTable.totalLength + routeTable.totalLength) / totalArcLength;

    const stationCentersX = stationEls.map((el) => {
      const r = el.getBoundingClientRect();
      return r.left - canvasRect.left + r.width * 0.5;
    });

    return {
      canvasWidth: canvasRect.width,
      heroPlaneWidth: planeWidth,
      routeLength,
      guideWidth,
      guideScale,
      entryTable,
      routeTable,
      exitTable,
      entryEnd,
      routeEnd,
      totalArcLength,
      stationCentersX,
    };
  };

  const applyStationHighlights = (
    planeX: number,
    trailU: number,
    isFlying: boolean,
    isFinished: boolean,
  ) => {
    if (!geometry) return;

    let closestIdx = -1;
    let closestDist = Infinity;

    if (isFlying) {
      geometry.stationCentersX.forEach((cx, idx) => {
        const d = Math.abs(planeX - cx);
        if (d < closestDist) {
          closestDist = d;
          closestIdx = idx;
        }
      });
    }

    const activeIdx = isFlying && closestDist <= 165 ? closestIdx : -1;

    stationEls.forEach((stationEl, idx) => {
      const cx = geometry!.stationCentersX[idx] ?? 0;
      const passed = isFinished || (isFlying && planeX >= cx - 36);
      const isActive = idx === activeIdx;

      stationEl.classList.toggle('is-passed', passed);
      stationEl.classList.toggle('is-active-station', isActive);

      // Direct GPU transform on art + cloud ONLY (zero CSS custom property cascade across entire station subtree!)
      let nextProx = 0;
      if (isFlying) {
        const dist = Math.abs(planeX - cx);
        if (dist < 340) {
          const raw = Math.exp(-(dist * dist) / (2 * 135 * 135));
          nextProx = raw > 0.003 ? Math.round(raw * 200) / 200 : 0;
        }
      }
      if (lastStationProx[idx] !== nextProx) {
        lastStationProx[idx] = nextProx;
        const artEl = stationArtEls[idx];
        const cloudEl = stationCloudEls[idx];
        if (artEl) {
          if (nextProx === 0) {
            artEl.style.transform = '';
          } else {
            const tiltSign = idx === 1 ? -2.2 : 2.2;
            artEl.style.transform = `translate3d(0, ${(-10 * nextProx).toFixed(2)}px, 0) scale(${(1 + 0.048 * nextProx).toFixed(4)}) rotate(${(tiltSign * nextProx).toFixed(2)}deg)`;
          }
        }
        if (cloudEl) {
          const isFlip = idx === 1;
          if (nextProx === 0) {
            cloudEl.style.transform = '';
          } else {
            const s = (1 + 0.025 * nextProx).toFixed(4);
            const sx = isFlip ? `-${s}` : s;
            cloudEl.style.transform = `translate3d(-50%, ${(3.5 * nextProx).toFixed(2)}px, 0) scale(${sx}, ${s})`;
          }
        }
      }
    });

    if (markerEls[0]) {
      markerEls[0].classList.toggle('is-passed', isFinished || trailU >= 0.25);
    }
    if (markerEls[1]) {
      markerEls[1].classList.toggle('is-passed', isFinished || trailU >= 0.72);
    }
  };

  const syncRouteDashArray = () => {
    if (!routeMaskEl || !geometry) return;
    if (lastRouteDashLength !== geometry.routeLength) {
      lastRouteDashLength = geometry.routeLength;
      routeMaskEl.style.strokeDasharray = `${geometry.routeLength}`;
    }
  };

  const renderFlight = (rawProgress: number, force = false) => {
    if (!geometry || !actorEl) return;

    const p = clamp(rawProgress, 0, 1);
    currentProgress = p;
    syncRouteDashArray();

    // Completely off-screen left before entry
    if (p <= 0.001) {
      if (!force && lastRenderPhase === 'before') return;
      lastRenderPhase = 'before';
      const first = geometry.entryTable.samples[0];
      if (actorEl.dataset.flightActive !== '0') {
        actorEl.dataset.flightActive = '0';
      }
      actorEl.style.opacity = '0';
      actorEl.style.visibility = 'hidden';
      actorEl.style.transform = `translate3d(${first.x.toFixed(2)}px, ${first.y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${first.rotDeg.toFixed(2)}deg) scale(${geometry.guideScale.toFixed(4)})`;

      if (routeMaskEl) {
        routeMaskEl.style.strokeDashoffset = `${geometry.routeLength}`;
      }
      applyStationHighlights(first.x, 0, false, false);
      return;
    }

    // Completely off-screen right after full exit
    if (p >= 0.999) {
      if (!force && lastRenderPhase === 'after') return;
      lastRenderPhase = 'after';
      const last = geometry.exitTable.samples[geometry.exitTable.samples.length - 1];
      if (actorEl.dataset.flightActive !== '0') {
        actorEl.dataset.flightActive = '0';
      }
      actorEl.style.opacity = '0';
      actorEl.style.visibility = 'hidden';
      actorEl.style.transform = `translate3d(${last.x.toFixed(2)}px, ${last.y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${last.rotDeg.toFixed(2)}deg) scale(${geometry.guideScale.toFixed(4)})`;

      if (routeMaskEl) {
        routeMaskEl.style.strokeDashoffset = '0';
      }
      applyStationHighlights(last.x, 1, false, true);
      return;
    }

    lastRenderPhase = 'flying';

    // Uniform arc-length sampling across all 3 segments -> constant screen-pixel speed
    const dist = p * geometry.totalArcLength;
    const entryLen = geometry.entryTable.totalLength;
    const routeLen = geometry.routeTable.totalLength;

    let sample: ArcSample;
    let trailU = 0;

    if (dist <= entryLen) {
      sample = sampleArcTable(geometry.entryTable, dist);
      trailU = 0;
    } else if (dist <= entryLen + routeLen) {
      const routeS = dist - entryLen;
      sample = sampleArcTable(geometry.routeTable, routeS);
      // Dashed golden-green trail draws directly behind the airplane's tail
      trailU = clamp(sample.uSvg - 0.045, 0, 1);
    } else {
      const exitS = dist - entryLen - routeLen;
      sample = sampleArcTable(geometry.exitTable, exitS);
      // Finish the remaining 4.5% of the dashed route smoothly as the tail clears Station 03
      const tailFinishDist = Math.max(48, geometry.guideWidth * 0.52);
      trailU = lerp(0.955, 1, clamp(exitS / tailFinishDist, 0, 1));
    }

    // Subtle organic breathing scale across the wave without distorting perceived velocity
    const waveScale = geometry.guideScale * (1 + Math.sin(p * Math.PI * 2) * 0.018);

    if (actorEl.dataset.flightActive !== '1') {
      actorEl.dataset.flightActive = '1';
      actorEl.style.visibility = 'visible';
      actorEl.style.opacity = '1';
    }
    actorEl.style.transform = `translate3d(${sample.x.toFixed(2)}px, ${sample.y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${sample.rotDeg.toFixed(2)}deg) scale(${waveScale.toFixed(4)})`;

    if (routeMaskEl) {
      routeMaskEl.style.strokeDashoffset = `${(geometry.routeLength * (1 - trailU)).toFixed(2)}`;
    }

    applyStationHighlights(sample.x, trailU, true, false);
  };

  const teardown = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }

    if (gsapCtx) {
      gsapCtx.revert();
      gsapCtx = null;
    }

    masterTrigger = null;
    geometry = null;
    lastGeomKey = '';
    currentProgress = 0;
    lastRenderPhase = 'none';
    lastStationProx = [];
    lastRouteDashLength = -1;

    // Restore Hero plane scroll wrapper & scene departure wrappers cleanly
    const planeScroll =
      heroPlaneScrollEl ?? document.querySelector<HTMLElement>('[data-hero-plane-scroll]');
    if (planeScroll) {
      planeScroll.style.transform = '';
      planeScroll.style.opacity = '';
    }

    document.querySelectorAll<HTMLElement>('[data-hero-scroll]').forEach((el) => {
      el.style.transform = '';
      el.style.opacity = '';
    });

    const heroTrailSvg = document.querySelector<SVGSVGElement>('[data-hero-takeoff-trail]');
    if (heroTrailSvg) {
      heroTrailSvg.style.opacity = '';
    }
    const heroTrailMask = document.querySelector<SVGPathElement>('[data-hero-trail-mask]');
    if (heroTrailMask) {
      heroTrailMask.style.strokeDasharray = '';
      heroTrailMask.style.strokeDashoffset = '';
    }

    const plane = heroPlaneEl ?? document.querySelector<HTMLElement>('.gp-hero__plane-img');
    if (plane) {
      plane.style.opacity = '';
    }

    // Reset flight actor
    const actor = actorEl ?? document.querySelector<HTMLElement>('[data-flight-actor]');
    if (actor) {
      actor.style.opacity = '';
      actor.style.visibility = '';
      actor.style.transform = '';
      actor.style.width = '';
    }

    // Restore Steps static state completely
    const steps = stepsEl ?? document.querySelector<HTMLElement>('.gp-steps');
    if (steps) {
      steps.classList.remove('is-flight-active');
      steps.querySelectorAll<HTMLElement>('[data-flight-station]').forEach((el) => {
        el.classList.remove('is-passed', 'is-active-station');
        el.style.removeProperty('--flyby-prox');
        const art = el.querySelector<HTMLElement>('.gp-steps__art');
        const cloud = el.querySelector<HTMLElement>('.gp-steps__cloud-3d');
        if (art) art.style.transform = '';
        if (cloud) cloud.style.transform = '';
      });
      steps.querySelectorAll<SVGGElement>('[data-flight-marker]').forEach((el) => {
        el.classList.remove('is-passed');
      });
      const mask = steps.querySelector<SVGPathElement>('[data-flight-route-mask]');
      if (mask) {
        mask.style.strokeDasharray = '';
        mask.style.strokeDashoffset = '';
      }
    }

    canvasEl = null;
    heroEl = null;
    heroCenterEl = null;
    heroPlaneScrollEl = null;
    heroPlaneEl = null;
    stepsEl = null;
    trajectorySvgEl = null;
    routePathEl = null;
    routeMaskEl = null;
    actorEl = null;
    stationEls = [];
    stationArtEls = [];
    stationCloudEls = [];
    markerEls = [];

    if (active) {
      active = false;
      ScrollTrigger.refresh();
    }
  };

  const setup = () => {
    teardown();

    if (prefersReducedMotion()) return;
    if (window.innerWidth < DESKTOP_MIN_WIDTH) return;
    if (!isHeroAndStepsVisible()) return;

    canvasEl = document.querySelector<HTMLElement>('.sky-canvas');
    heroEl = document.querySelector<HTMLElement>('#hero');
    heroCenterEl = heroEl?.querySelector<HTMLElement>('.gp-hero__center') ?? null;
    heroPlaneScrollEl = heroEl?.querySelector<HTMLElement>('[data-hero-plane-scroll]') ?? null;
    heroPlaneEl = heroEl?.querySelector<HTMLElement>('.gp-hero__plane-img') ?? null;
    stepsEl = document.querySelector<HTMLElement>('.gp-steps');
    trajectorySvgEl = stepsEl?.querySelector<SVGSVGElement>('.gp-steps__trajectory') ?? null;
    routePathEl = stepsEl?.querySelector<SVGPathElement>('[data-flight-route-path]') ?? null;
    routeMaskEl = stepsEl?.querySelector<SVGPathElement>('[data-flight-route-mask]') ?? null;
    actorEl = document.querySelector<HTMLElement>('[data-flight-actor]');

    if (
      !canvasEl ||
      !heroEl ||
      !heroPlaneEl ||
      !stepsEl ||
      !trajectorySvgEl ||
      !routePathEl ||
      !routeMaskEl ||
      !actorEl
    ) {
      teardown();
      return;
    }

    stationEls = Array.from(stepsEl.querySelectorAll<HTMLElement>('[data-flight-station]'));
    stationArtEls = stationEls.map((el) => el.querySelector<HTMLElement>('.gp-steps__art'));
    stationCloudEls = stationEls.map((el) => el.querySelector<HTMLElement>('.gp-steps__cloud-3d'));
    markerEls = Array.from(stepsEl.querySelectorAll<SVGGElement>('[data-flight-marker]'));

    geometry = measureGeometry();
    if (!geometry) {
      // Wait for image decode/layout if hero plane hasn't finished loading yet
      const planeImg =
        heroPlaneEl instanceof HTMLImageElement
          ? heroPlaneEl
          : heroPlaneEl.querySelector<HTMLImageElement>('img');
      if (planeImg && !planeImg.complete) {
        planeImg.addEventListener('load', scheduleSync, { once: true });
      }
      teardown();
      return;
    }

    actorEl.style.width = `${geometry.heroPlaneWidth}px`;
    stepsEl.classList.add('is-flight-active');

    const heroCopyEl = heroEl.querySelector<HTMLElement>('[data-hero-scroll="copy"]');
    const heroHaloEl = heroEl.querySelector<HTMLElement>('[data-hero-scroll="halo"]');
    const heroLeftEl = heroEl.querySelector<HTMLElement>('[data-hero-scroll="left"]');
    const heroRightEl = heroEl.querySelector<HTMLElement>('[data-hero-scroll="right"]');
    const heroShelfEl = heroEl.querySelector<HTMLElement>('[data-hero-scroll="shelf"]');
    const heroTrailSvgEl = heroEl.querySelector<SVGSVGElement>('[data-hero-takeoff-trail]');
    const heroTrailMaskEl = heroEl.querySelector<SVGPathElement>('[data-hero-trail-mask]');
    const heroTrailPathEl = heroEl.querySelector<SVGPathElement>('[data-hero-trail-path]');

    const heroTrailLength = heroTrailPathEl ? heroTrailPathEl.getTotalLength() : 0;
    if (heroTrailMaskEl && heroTrailLength > 0) {
      heroTrailMaskEl.style.strokeDasharray = `${heroTrailLength}`;
      heroTrailMaskEl.style.strokeDashoffset = `${heroTrailLength}`;
    }

    const flightProxy = { progress: 0 };

    gsapCtx = gsap.context(() => {
      // 1. Cohesive Hero Departure + Takeoff Contrail:
      //    - Beat 1 (0 -> 0.22): Gentle runway roll in center so micro-scrolls keep Hero balanced.
      //    - Beat 2 (0.22 -> 1.0): Hippo Pilot sweeps off the right viewport edge, drawing a golden-green
      //      dashed contrail while flanking spoon, ticket, halo & copy softly recede as one unified frame.
      if (heroPlaneScrollEl) {
        const heroExitTl = gsap.timeline({
          scrollTrigger: {
            trigger: heroEl,
            start: 'top top',
            end: '66% top',
            scrub: 1.05,
            invalidateOnRefresh: true,
          },
        });

        // Beat 1: Subtle gathering of momentum right in the center
        heroExitTl
          .to(
            heroPlaneScrollEl,
            {
              x: () => Math.min(54, window.innerWidth * 0.04),
              y: 10,
              rotation: 3.5,
              scale: 0.99,
              duration: 0.22,
              ease: MOTION_EASE.exit,
            },
            0,
          )
          // Beat 2: Graceful sweeping takeoff past the right viewport edge
          .to(
            heroPlaneScrollEl,
            {
              x: () => window.innerWidth * 0.68 + 260,
              y: -44,
              rotation: -6.5,
              scale: 0.8,
              duration: 0.78,
              ease: MOTION_EASE.exit,
            },
            0.22,
          )
          // Soft edge fade only once past the right edge
          .to(
            heroPlaneScrollEl,
            {
              opacity: 0,
              duration: 0.14,
              ease: 'none',
            },
            0.86,
          );

        // Takeoff dashed contrail (clean dashes without white ribbon) — draws right behind the plane's tail
        if (heroTrailSvgEl && heroTrailMaskEl && heroTrailLength > 0) {
          heroExitTl
            .to(
              heroTrailSvgEl,
              {
                opacity: 0.9,
                duration: 0.2,
                ease: 'sine.out',
              },
              0.08,
            )
            .to(
              heroTrailMaskEl,
              {
                strokeDashoffset: 0,
                duration: 0.72,
                ease: MOTION_EASE.exit,
              },
              0.1,
            )
            .to(
              heroTrailSvgEl,
              {
                opacity: 0.2,
                duration: 0.24,
                ease: 'sine.in',
              },
              0.76,
            );
        }

        // Immediate, clearly visible scene parting right from scroll start (0)
        if (heroLeftEl) {
          heroExitTl.to(
            heroLeftEl,
            {
              x: -115,
              y: -52,
              scale: 0.88,
              rotation: -8,
              opacity: 0.1,
              duration: 0.84,
              ease: MOTION_EASE.exit,
            },
            0,
          );
        }

        if (heroRightEl) {
          heroExitTl.to(
            heroRightEl,
            {
              x: 115,
              y: -44,
              scale: 0.88,
              rotation: 7,
              opacity: 0.1,
              duration: 0.84,
              ease: MOTION_EASE.exit,
            },
            0,
          );
        }

        if (heroHaloEl) {
          heroExitTl.to(
            heroHaloEl,
            {
              scale: 0.8,
              opacity: 0.08,
              duration: 0.82,
              ease: MOTION_EASE.exit,
            },
            0,
          );
        }

        if (heroCopyEl) {
          heroExitTl.to(
            heroCopyEl,
            {
              y: -48,
              scale: 0.96,
              opacity: 0.2,
              duration: 0.8,
              ease: MOTION_EASE.exit,
            },
            0,
          );
        }

        if (heroShelfEl) {
          heroExitTl.to(
            heroShelfEl,
            {
              y: -26,
              opacity: 0.32,
              duration: 0.78,
              ease: MOTION_EASE.exit,
            },
            0.04,
          );
        }
      }

      // 2. Constant Arc-Length Scroll-Scrubbed Block 2 Route Flight + Synced SVG Route Drawing
      // Enters smoothly from off-screen left as Hero exits right, maintains uniform pixel speed across
      // 01 -> 02 -> 03, and exits completely off-screen right just before Block 3's Hippo flies in from left.
      const flightTween = gsap.to(flightProxy, {
        progress: 1,
        ease: 'none',
        onUpdate: () => {
          renderFlight(flightProxy.progress);
        },
        scrollTrigger: {
          trigger: stepsEl,
          start: 'top 50%',
          end: 'bottom 82%',
          scrub: 0.55,
          invalidateOnRefresh: true,
          onRefresh: (self) => {
            const fresh = measureGeometry();
            if (fresh && actorEl) {
              geometry = fresh;
              actorEl.style.width = `${fresh.heroPlaneWidth}px`;
            }
            renderFlight(self.progress, true);
          },
        },
      });

      masterTrigger = flightTween.scrollTrigger ?? null;
    });

    active = true;
    ScrollTrigger.refresh();
  };

  const scheduleSync = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
    }
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      setup();
    });
  };

  const handleResize = () => {
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
    }
    resizeTimer = window.setTimeout(() => {
      resizeTimer = null;
      if (window.innerWidth < DESKTOP_MIN_WIDTH) {
        teardown();
        return;
      }
      if (!active) {
        scheduleSync();
        return;
      }
      // Single pass: ScrollTrigger.refresh() triggers onRefresh -> measureGeometry() + renderFlight()
      ScrollTrigger.refresh();
    }, 120);
  };

  const handleReducedMotionChange = () => {
    if (reducedMotionQuery.matches) {
      teardown();
    } else {
      scheduleSync();
    }
  };

  const handleWindowLoad = () => {
    if (active) {
      ScrollTrigger.refresh();
    } else {
      scheduleSync();
    }
  };

  window.addEventListener('resize', handleResize);
  window.addEventListener('load', handleWindowLoad);
  reducedMotionQuery.addEventListener('change', handleReducedMotionChange);

  // Initial mount after layout settles
  scheduleSync();

  return () => {
    if (resizeTimer !== null) {
      window.clearTimeout(resizeTimer);
    }
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('load', handleWindowLoad);
    reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);
    teardown();
  };
}
