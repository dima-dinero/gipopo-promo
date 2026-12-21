import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

interface Point2D {
  x: number;
  y: number;
}

interface FlightGeometry {
  canvasWidth: number;
  heroPlaneCx: number;
  heroPlaneCy: number;
  heroPlaneWidth: number;
  diveTarget: Point2D;
  diveC1: Point2D;
  diveC2: Point2D;
  svgLeft: number;
  svgTop: number;
  svgWidth: number;
  svgHeight: number;
  routeLength: number;
  elevation: number;
  guideScale: number;
  entryStart: Point2D;
  curveStart: Point2D;
  curveStartRot: number;
  curveEnd: Point2D;
  curveEndRot: number;
  exitTarget: Point2D;
}

const DESKTOP_MIN_WIDTH = 1021;

// Normalized Block 2 route-flight phase boundaries (p ∈ [0, 1] across Steps V2 scroll)
const ENTRY_END = 0.14; // Smooth nose-first arrival from left edge -> Station 01 route start
const ROUTE_END = 0.84; // Nose-first glide along SVG route 01 -> 02 -> 03 + synced trail draw
// EXIT: 0.84 -> 1.00 — Graceful exit bank downward-right past Station 03 toward Block 3

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function easeOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutQuad(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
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
  let heroPlaneEl: HTMLImageElement | null = null;
  let lowerCloudsEl: HTMLElement | null = null;
  let stepsEl: HTMLElement | null = null;
  let trajectorySvgEl: SVGSVGElement | null = null;
  let actorEl: HTMLElement | null = null;
  let stationEls: HTMLElement[] = [];
  let markerEls: SVGGElement[] = [];

  const sampleCurveAt = (
    u: number,
    geom: FlightGeometry,
  ): { x: number; y: number; rotDeg: number } => {
    if (!routePathEl) {
      return { x: geom.curveStart.x, y: geom.curveStart.y, rotDeg: 0 };
    }

    const clampedU = clamp(u, 0, 1);
    const len = clampedU * geom.routeLength;
    const pt = routePathEl.getPointAtLength(len);
    const ptPrev = routePathEl.getPointAtLength(Math.max(0, len - 3));
    const ptNext = routePathEl.getPointAtLength(Math.min(geom.routeLength, len + 3));

    const scaleX = geom.svgWidth / 1200;
    const scaleY = geom.svgHeight / 280;

    const x = geom.svgLeft + pt.x * scaleX;
    const y = geom.svgTop + pt.y * scaleY - geom.elevation;

    const dx = (ptNext.x - ptPrev.x) * scaleX;
    const dy = (ptNext.y - ptPrev.y) * scaleY;
    const rawDeg = Math.atan2(dy, dx) * (180 / Math.PI);
    // Dampen slope so the 3/4-view airplane banks naturally without over-pitching
    const rotDeg = clamp(rawDeg * 0.56, -12.5, 13.5);

    return { x, y, rotDeg };
  };

  const measureGeometry = (): FlightGeometry | null => {
    if (
      !canvasEl ||
      !heroEl ||
      !heroPlaneEl ||
      !lowerCloudsEl ||
      !trajectorySvgEl ||
      !routePathEl
    ) {
      return null;
    }

    const canvasRect = canvasEl.getBoundingClientRect();
    const planeRect = heroPlaneEl.getBoundingClientRect();
    const lowerCloudsRect = lowerCloudsEl.getBoundingClientRect();
    const svgRect = trajectorySvgEl.getBoundingClientRect();

    if (
      canvasRect.width < 100 ||
      planeRect.width < 40 ||
      svgRect.width < 100 ||
      svgRect.height < 40
    ) {
      return null;
    }

    const routeLength = routePathEl.getTotalLength();
    if (!Number.isFinite(routeLength) || routeLength <= 0) {
      return null;
    }

    const heroPlaneCx = planeRect.left - canvasRect.left + planeRect.width / 2;
    const heroPlaneCy = planeRect.top - canvasRect.top + planeRect.height / 2;

    // Right foreground cloud dive target (computed from untransformed wrapper)
    const lowerCloudsTop = lowerCloudsRect.top - canvasRect.top;
    const diveTarget: Point2D = {
      x: Math.min(canvasRect.width * 0.81, heroPlaneCx + Math.max(250, canvasRect.width * 0.27)),
      y: lowerCloudsTop + lowerCloudsRect.height * 0.44,
    };

    const dx = diveTarget.x - heroPlaneCx;
    const dy = diveTarget.y - heroPlaneCy;
    const diveC1: Point2D = {
      x: heroPlaneCx + dx * 0.54,
      y: heroPlaneCy + dy * 0.08,
    };
    const diveC2: Point2D = {
      x: diveTarget.x - dx * 0.08,
      y: diveTarget.y - dy * 0.46,
    };

    const svgLeft = svgRect.left - canvasRect.left;
    const svgTop = svgRect.top - canvasRect.top;

    // Guide plane size (~140-156px wide) proportional to hero plane
    const guideWidth = clamp(planeRect.width * 0.43, 126, 156);
    const guideScale = guideWidth / planeRect.width;
    // Glides cleanly in the sky corridor right above the 3D station objects and clear of header
    const elevation = clamp(svgRect.height * 0.29, 66, 82);

    const partialGeom: FlightGeometry = {
      canvasWidth: canvasRect.width,
      heroPlaneCx,
      heroPlaneCy,
      heroPlaneWidth: planeRect.width,
      diveTarget,
      diveC1,
      diveC2,
      svgLeft,
      svgTop,
      svgWidth: svgRect.width,
      svgHeight: svgRect.height,
      routeLength,
      elevation,
      guideScale,
      entryStart: { x: 0, y: 0 },
      curveStart: { x: 0, y: 0 },
      curveStartRot: 0,
      curveEnd: { x: 0, y: 0 },
      curveEndRot: 0,
      exitTarget: { x: 0, y: 0 },
    };

    const startSample = sampleCurveAt(0, partialGeom);
    const endSample = sampleCurveAt(1, partialGeom);

    partialGeom.curveStart = { x: startSample.x, y: startSample.y };
    partialGeom.curveStartRot = startSample.rotDeg;
    partialGeom.curveEnd = { x: endSample.x, y: endSample.y };
    partialGeom.curveEndRot = endSample.rotDeg;

    // Emerge nose-first from the left cloud edge just outside Station 01
    partialGeom.entryStart = {
      x: Math.max(guideWidth * 0.36, svgLeft - 34),
      y: startSample.y + 34,
    };

    // Bank gracefully downward-right past Station 03 toward future Block 3 (Табло вылетов)
    partialGeom.exitTarget = {
      x: Math.min(canvasRect.width - guideWidth * 0.58, svgLeft + svgRect.width + 12),
      y: endSample.y + 46,
    };

    return partialGeom;
  };

  const applyStationHighlights = (p: number, trailU: number) => {
    const s1Passed = p >= 0.14;
    const s2Passed = p >= 0.48;
    const s3Passed = p >= 0.8;

    const activeIndex =
      p < 0.1 ? -1 : p < 0.46 ? 0 : p < 0.78 ? 1 : 2;

    const passedFlags = [s1Passed, s2Passed, s3Passed];

    stationEls.forEach((stationEl, idx) => {
      stationEl.classList.toggle('is-passed', Boolean(passedFlags[idx]));
      stationEl.classList.toggle('is-active-station', idx === activeIndex);
    });

    if (markerEls[0]) {
      markerEls[0].classList.toggle('is-passed', trailU >= 0.25);
    }
    if (markerEls[1]) {
      markerEls[1].classList.toggle('is-passed', trailU >= 0.72);
    }
  };

  const renderFlight = (rawProgress: number) => {
    if (!geometry || !actorEl) return;

    const p = clamp(rawProgress, 0, 1);
    currentProgress = p;

    // Keep the Hero center hippo plane 100% stationary & visible at all times.
    // The guide plane only flies nose-first across Block 2's dashed route (01 -> 02 -> 03).
    if (p <= 0.004) {
      actorEl.style.opacity = '0';
      actorEl.style.visibility = 'hidden';
      actorEl.style.transform = `translate3d(${geometry.entryStart.x.toFixed(2)}px, ${geometry.entryStart.y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(-9deg) scale(${(geometry.guideScale * 0.82).toFixed(4)})`;

      if (routeMaskEl) {
        routeMaskEl.style.strokeDasharray = `${geometry.routeLength}`;
        routeMaskEl.style.strokeDashoffset = `${geometry.routeLength}`;
      }
      applyStationHighlights(0, 0);
      return;
    }

    let x = geometry.entryStart.x;
    let y = geometry.entryStart.y;
    let scale = geometry.guideScale;
    let rotDeg = 0;
    let opacity = 1;
    let trailU = 0;

    if (p <= ENTRY_END) {
      // Smooth nose-first emergence from the left edge onto Station 01 route start
      const t = easeOutCubic(p / ENTRY_END);
      const c1: Point2D = {
        x: lerp(geometry.entryStart.x, geometry.curveStart.x, 0.42),
        y: geometry.entryStart.y - 6,
      };
      const c2: Point2D = {
        x: lerp(geometry.entryStart.x, geometry.curveStart.x, 0.78),
        y: geometry.curveStart.y + 8,
      };
      const pt = evalCubicBezier(geometry.entryStart, c1, c2, geometry.curveStart, t);

      x = pt.x;
      y = pt.y;
      scale = lerp(geometry.guideScale * 0.82, geometry.guideScale, t);
      rotDeg = lerp(-9, geometry.curveStartRot, t);
      opacity = smoothstep(t / 0.48);
      trailU = 0;
    } else if (p <= ROUTE_END) {
      // Glide nose-first left-to-right directly along the golden-green dashed wave
      const u = clamp((p - ENTRY_END) / (ROUTE_END - ENTRY_END), 0, 1);
      const sample = sampleCurveAt(u, geometry);

      x = sample.x;
      y = sample.y;
      const waveScaleOffset = Math.sin(u * Math.PI * 2) * 0.025;
      scale = geometry.guideScale * (1 + waveScaleOffset);
      rotDeg = sample.rotDeg;
      opacity = 1;

      // Dashed golden-green trail draws directly behind the airplane's tail
      trailU = clamp(u - 0.045, 0, 1);
    } else {
      // Past Station 03 — bank gracefully downward-right toward future Block 3 (Табло вылетов)
      const t = easeOutCubic((p - ROUTE_END) / (1 - ROUTE_END));
      const c1: Point2D = {
        x: lerp(geometry.curveEnd.x, geometry.exitTarget.x, 0.45),
        y: geometry.curveEnd.y + 4,
      };
      const c2: Point2D = {
        x: lerp(geometry.curveEnd.x, geometry.exitTarget.x, 0.82),
        y: geometry.exitTarget.y - 16,
      };
      const pt = evalCubicBezier(geometry.curveEnd, c1, c2, geometry.exitTarget, t);

      x = pt.x;
      y = pt.y;
      scale = lerp(geometry.guideScale, geometry.guideScale * 0.96, t);
      rotDeg = lerp(geometry.curveEndRot, 11.5, smoothstep(t));
      opacity = 1;

      // Finish drawing the final 4.5% of the dashed route right behind the tail
      trailU = lerp(0.955, 1, clamp(t / 0.42, 0, 1));
    }

    actorEl.style.visibility = opacity > 0.004 ? 'visible' : 'hidden';
    actorEl.style.opacity = opacity.toFixed(4);
    actorEl.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) translate(-50%, -50%) rotate(${rotDeg.toFixed(2)}deg) scale(${scale.toFixed(4)})`;

    if (routeMaskEl) {
      routeMaskEl.style.strokeDasharray = `${geometry.routeLength}`;
      routeMaskEl.style.strokeDashoffset = `${(geometry.routeLength * (1 - trailU)).toFixed(2)}`;
    }

    applyStationHighlights(p, trailU);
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
    currentProgress = 0;

    // Restore Hero plane visibility cleanly
    const plane = heroPlaneEl ?? document.querySelector<HTMLImageElement>('.gp-hero__plane-img');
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
    heroPlaneEl = null;
    lowerCloudsEl = null;
    stepsEl = null;
    trajectorySvgEl = null;
    routePathEl = null;
    routeMaskEl = null;
    actorEl = null;
    stationEls = [];
    markerEls = [];

    if (active) {
      active = false;
      ScrollTrigger.refresh();
    }
  };

  const setup = () => {
    teardown();

    if (reducedMotionQuery.matches) return;
    if (window.innerWidth < DESKTOP_MIN_WIDTH) return;
    if (!isHeroAndStepsVisible()) return;

    canvasEl = document.querySelector<HTMLElement>('.sky-canvas');
    heroEl = document.querySelector<HTMLElement>('#hero');
    heroPlaneEl = heroEl?.querySelector<HTMLImageElement>('.gp-hero__plane-img') ?? null;
    lowerCloudsEl = heroEl?.querySelector<HTMLElement>('.gp-hero__lower-clouds') ?? null;
    stepsEl = document.querySelector<HTMLElement>('.gp-steps');
    trajectorySvgEl = stepsEl?.querySelector<SVGSVGElement>('.gp-steps__trajectory') ?? null;
    routePathEl = stepsEl?.querySelector<SVGPathElement>('[data-flight-route-path]') ?? null;
    routeMaskEl = stepsEl?.querySelector<SVGPathElement>('[data-flight-route-mask]') ?? null;
    actorEl = document.querySelector<HTMLElement>('[data-flight-actor]');

    if (
      !canvasEl ||
      !heroEl ||
      !heroPlaneEl ||
      !lowerCloudsEl ||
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
    markerEls = Array.from(stepsEl.querySelectorAll<SVGGElement>('[data-flight-marker]'));

    geometry = measureGeometry();
    if (!geometry) {
      // Wait for image decode/layout if hero plane hasn't finished loading yet
      if (!heroPlaneEl.complete) {
        heroPlaneEl.addEventListener('load', scheduleSync, { once: true });
      }
      teardown();
      return;
    }

    actorEl.style.width = `${geometry.heroPlaneWidth}px`;
    stepsEl.classList.add('is-flight-active');

    const lowerLeft = heroEl.querySelector<HTMLElement>('.gp-hero__lower-cloud--left');
    const lowerRight = heroEl.querySelector<HTMLElement>('.gp-hero__lower-cloud--right');
    const ambientLeft = heroEl.querySelector<HTMLElement>('.gp-hero__ambient--top-left');
    const ambientRight = heroEl.querySelector<HTMLElement>('.gp-hero__ambient--top-right');
    const haloLeft = heroEl.querySelector<HTMLElement>('.gp-hero__halo-cloud--back-left');
    const haloRight = heroEl.querySelector<HTMLElement>('.gp-hero__halo-cloud--back-right');

    const flightProxy = { progress: 0 };

    gsapCtx = gsap.context(() => {
      // 1. Organic Asymmetric Multi-Layer Cloud Parallax (weightless atmospheric drift, ZERO flips)
      const cloudTl = gsap.timeline({
        scrollTrigger: {
          trigger: heroEl,
          start: 'top top',
          end: 'bottom top',
          scrub: 1.05,
          invalidateOnRefresh: true,
        },
      });

      // Closest foreground left cloud — sweeps wider and lifts higher
      if (lowerLeft) {
        cloudTl.to(
          lowerLeft,
          {
            xPercent: -30,
            y: -44,
            scale: 1.09,
            duration: 0.92,
            ease: 'power1.inOut',
          },
          0,
        );
      }

      // Foreground right cloud — enters a subtle beat later, glides gentler & lower (breaks elevator-door symmetry)
      if (lowerRight) {
        cloudTl.to(
          lowerRight,
          {
            xPercent: 20,
            y: -16,
            scale: 1.04,
            duration: 0.94,
            ease: 'sine.out',
          },
          0.06,
        );
      }

      // High-altitude left cloud — lifts calmly upward with soft horizontal drift
      if (ambientLeft) {
        cloudTl.to(
          ambientLeft,
          {
            xPercent: -9,
            y: -38,
            duration: 0.96,
            ease: 'sine.inOut',
          },
          0.04,
        );
      }

      // High-altitude right cloud — catches faster crosswind horizontally with lighter vertical lift
      if (ambientRight) {
        cloudTl.to(
          ambientRight,
          {
            xPercent: 18,
            y: -14,
            scale: 1.03,
            duration: 1,
            ease: 'power1.out',
          },
          0,
        );
      }

      // Deep mid-halo clouds behind the plane — staggered mist drift at different depth speeds
      if (haloLeft) {
        cloudTl.to(
          haloLeft,
          {
            xPercent: -14,
            y: -6,
            opacity: 0.54,
            duration: 0.9,
            ease: 'sine.out',
          },
          0.1,
        );
      }

      if (haloRight) {
        cloudTl.to(
          haloRight,
          {
            xPercent: 7,
            y: -24,
            opacity: 0.62,
            duration: 0.96,
            ease: 'sine.inOut',
          },
          0.02,
        );
      }

      // 2. Scroll-Scrubbed Block 2 Route Flight + Synced SVG Route Drawing
      // (Hero center hippo plane stays stationary; guide plane sweeps across 01 -> 02 -> 03)
      const flightTween = gsap.to(flightProxy, {
        progress: 1,
        ease: 'none',
        onUpdate: () => {
          renderFlight(flightProxy.progress);
        },
        scrollTrigger: {
          trigger: stepsEl,
          start: 'top 86%',
          end: 'bottom bottom',
          scrub: 0.65,
          invalidateOnRefresh: true,
          onRefresh: (self) => {
            const fresh = measureGeometry();
            if (fresh && actorEl) {
              geometry = fresh;
              actorEl.style.width = `${fresh.heroPlaneWidth}px`;
            }
            renderFlight(self.progress);
          },
        },
      });

      masterTrigger = flightTween.scrollTrigger ?? null;
    });

    active = true;
    ScrollTrigger.refresh();
    renderFlight(masterTrigger?.progress ?? currentProgress);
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
      const fresh = measureGeometry();
      if (fresh && actorEl) {
        geometry = fresh;
        actorEl.style.width = `${fresh.heroPlaneWidth}px`;
      }
      ScrollTrigger.refresh();
      renderFlight(masterTrigger?.progress ?? currentProgress);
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
      const fresh = measureGeometry();
      if (fresh && actorEl) {
        geometry = fresh;
        actorEl.style.width = `${fresh.heroPlaneWidth}px`;
      }
      ScrollTrigger.refresh();
      renderFlight(masterTrigger?.progress ?? currentProgress);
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
