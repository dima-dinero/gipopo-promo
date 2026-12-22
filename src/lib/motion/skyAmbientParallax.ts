import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MOTION_EASE, prefersReducedMotion } from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

interface BandBinding {
  bandEl: HTMLElement;
  targetEl: HTMLElement;
  lastTop: number;
  lastHeight: number;
}

function parseNumberAttr(el: HTMLElement, name: string, fallback: number): number {
  const raw = el.getAttribute(name);
  if (!raw) return fallback;
  const parsed = Number.parseFloat(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

/**
 * Ambient Sky Backdrop Controller (Blocks 4-7: #prizes, #passport, #products, #info-desk)
 *
 * 1. Dynamically anchors each backdrop band (`top`, `height`) to its target section relative to
 *    `.sky-canvas`, staying locked through Products filter changes, InfoDesk tabs/accordions,
 *    font loads, and viewport resizes.
 * 2. Drives isolated multi-depth ScrollTrigger parallax (`[data-ambient-parallax]`) and gentle
 *    off-screen-paused ambient float (`[data-ambient-float]`) with zero transform collisions.
 * 3. Under `prefers-reduced-motion: reduce`, keeps band geometry synced statically with zero motion.
 */
export function initSkyAmbientParallax(): () => void {
  const rootEl = document.querySelector<HTMLElement>('[data-sky-ambient]');
  const canvasEl = document.querySelector<HTMLElement>('.sky-canvas');

  if (!rootEl || !canvasEl) {
    return () => {};
  }

  const bandEls = Array.from(rootEl.querySelectorAll<HTMLElement>('[data-ambient-band]'));
  const bindings: BandBinding[] = [];

  for (const bandEl of bandEls) {
    const selector = bandEl.getAttribute('data-ambient-target');
    if (!selector) continue;
    const targetEl = document.querySelector<HTMLElement>(selector);
    if (!targetEl) continue;

    bindings.push({
      bandEl,
      targetEl,
      lastTop: Number.NaN,
      lastHeight: Number.NaN,
    });
  }

  if (bindings.length === 0) {
    return () => {};
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let gsapCtx: gsap.Context | null = null;
  let resizeRafId: number | null = null;
  let refreshTimer: number | null = null;
  let isSyncingFromRefreshInit = false;

  const syncBands = (): boolean => {
    const canvasRect = canvasEl.getBoundingClientRect();
    let changed = false;

    for (const binding of bindings) {
      const targetRect = binding.targetEl.getBoundingClientRect();
      const nextTop = Math.round(targetRect.top - canvasRect.top);
      const nextHeight = Math.round(targetRect.height);

      if (
        Number.isNaN(binding.lastTop) ||
        Math.abs(binding.lastTop - nextTop) >= 1 ||
        Math.abs(binding.lastHeight - nextHeight) >= 1
      ) {
        binding.bandEl.style.top = `${nextTop}px`;
        binding.bandEl.style.height = `${nextHeight}px`;
        binding.lastTop = nextTop;
        binding.lastHeight = nextHeight;
        changed = true;
      }

      if (!binding.bandEl.classList.contains('is-positioned')) {
        binding.bandEl.classList.add('is-positioned');
      }
    }

    return changed;
  };

  const teardownMotion = () => {
    if (gsapCtx) {
      gsapCtx.revert();
      gsapCtx = null;
    }
  };

  const setupMotion = () => {
    teardownMotion();
    syncBands();

    if (prefersReducedMotion()) {
      return;
    }

    gsapCtx = gsap.context(() => {
      for (const { bandEl, targetEl } of bindings) {
        const parallaxEls = Array.from(
          bandEl.querySelectorAll<HTMLElement>('[data-ambient-parallax]'),
        );
        const floatEls = Array.from(
          bandEl.querySelectorAll<HTMLElement>('[data-ambient-float]'),
        );

        const getTravelScale = () => (window.innerWidth <= 900 ? 0.55 : 1);

        // 1. Multi-depth scrubbed scroll parallax on outer motion wrapper
        for (const el of parallaxEls) {
          const speed = parseNumberAttr(el, 'data-speed', 42);
          const driftX = parseNumberAttr(el, 'data-drift-x', 0);

          const fromVars: gsap.TweenVars = {
            y: () => -speed * getTravelScale(),
          };
          const toVars: gsap.TweenVars = {
            y: () => speed * getTravelScale(),
            ease: 'none',
            scrollTrigger: {
              trigger: targetEl,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1.0,
              invalidateOnRefresh: true,
            },
          };

          if (driftX !== 0) {
            fromVars.x = () => -driftX * getTravelScale();
            toVars.x = () => driftX * getTravelScale();
          }

          gsap.fromTo(el, fromVars, toVars);
        }

        // 2. Ultra-gentle ambient breathing float on inner wrapper — paused when band is off-screen
        const bandFloatTweens: gsap.core.Tween[] = [];

        for (const el of floatEls) {
          const ampY = parseNumberAttr(el, 'data-float-y', 6);
          const ampRot = parseNumberAttr(el, 'data-float-rot', 1);
          const duration = parseNumberAttr(el, 'data-float-dur', 6);
          const delay = parseNumberAttr(el, 'data-float-delay', 0);

          const tween = gsap.to(el, {
            y: ampY,
            rotation: ampRot,
            duration,
            delay,
            ease: MOTION_EASE.drift,
            yoyo: true,
            repeat: -1,
            paused: true,
          });
          bandFloatTweens.push(tween);
        }

        if (bandFloatTweens.length > 0) {
          const playBand = () => {
            for (const t of bandFloatTweens) t.play();
          };
          const pauseBand = () => {
            for (const t of bandFloatTweens) t.pause();
          };

          const st = ScrollTrigger.create({
            trigger: targetEl,
            start: 'top bottom+=140',
            end: 'bottom top-=140',
            onEnter: playBand,
            onEnterBack: playBand,
            onLeave: pauseBand,
            onLeaveBack: pauseBand,
            onRefresh: (self) => {
              if (self.isActive) {
                playBand();
              } else {
                pauseBand();
              }
            },
          });

          if (st.isActive) {
            playBand();
          }
        }
      }
    }, rootEl);
  };

  const handleRefreshInit = () => {
    isSyncingFromRefreshInit = true;
    syncBands();
    isSyncingFromRefreshInit = false;
  };

  const scheduleLayoutSync = () => {
    if (isSyncingFromRefreshInit) return;

    if (resizeRafId !== null) {
      window.cancelAnimationFrame(resizeRafId);
    }

    resizeRafId = window.requestAnimationFrame(() => {
      resizeRafId = null;
      const changed = syncBands();

      if (changed && !prefersReducedMotion()) {
        if (refreshTimer !== null) {
          window.clearTimeout(refreshTimer);
        }
        refreshTimer = window.setTimeout(() => {
          refreshTimer = null;
          ScrollTrigger.refresh();
        }, 90);
      }
    });
  };

  // Observe `.sky-canvas` and every anchored section so dynamic height changes
  // (Products category filtering, InfoDesk tab switches / FAQ accordions) keep bands locked.
  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(scheduleLayoutSync);
    resizeObserver.observe(canvasEl);
    for (const { targetEl } of bindings) {
      resizeObserver.observe(targetEl);
    }
  }

  const handleReducedMotionChange = () => {
    setupMotion();
    if (!prefersReducedMotion()) {
      ScrollTrigger.refresh();
    }
  };

  const handleWindowLoad = () => {
    scheduleLayoutSync();
  };

  ScrollTrigger.addEventListener('refreshInit', handleRefreshInit);
  window.addEventListener('resize', scheduleLayoutSync, { passive: true });
  window.addEventListener('load', handleWindowLoad);
  reducedMotionQuery.addEventListener('change', handleReducedMotionChange);

  setupMotion();

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleLayoutSync).catch(() => {});
  }

  return () => {
    if (resizeRafId !== null) {
      window.cancelAnimationFrame(resizeRafId);
      resizeRafId = null;
    }
    if (refreshTimer !== null) {
      window.clearTimeout(refreshTimer);
      refreshTimer = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    ScrollTrigger.removeEventListener('refreshInit', handleRefreshInit);
    window.removeEventListener('resize', scheduleLayoutSync);
    window.removeEventListener('load', handleWindowLoad);
    reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);
    teardownMotion();
  };
}
