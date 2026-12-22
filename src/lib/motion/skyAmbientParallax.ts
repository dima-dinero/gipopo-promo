import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  MOTION_EASE,
  prefersReducedMotion,
  scheduleScrollTriggerRefresh,
} from './motionTokens';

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
 * - Batched read-then-write `syncBands()` (zero interleaved layout reflows).
 * - Pauses BOTH GSAP floats AND CSS drifting clouds whenever a band is off-screen (`.is-in-view`).
 * - Uses `gsap.matchMedia()` so desktop-only parallax/float tweens never run on mobile (`<=680px`).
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
  let mm: gsap.MatchMedia | null = null;
  let resizeRafId: number | null = null;
  let isSyncingFromRefreshInit = false;

  // Strictly separated READ pass -> WRITE pass (eliminates 4 consecutive forced reflows!)
  const syncBands = (): boolean => {
    const canvasTop = canvasEl.getBoundingClientRect().top;
    const measured: Array<{ top: number; height: number }> = new Array(bindings.length);

    for (let i = 0; i < bindings.length; i++) {
      const r = bindings[i].targetEl.getBoundingClientRect();
      measured[i] = {
        top: Math.round(r.top - canvasTop),
        height: Math.round(r.height),
      };
    }

    let significantHeightChange = false;
    for (let i = 0; i < bindings.length; i++) {
      const binding = bindings[i];
      const { top: nextTop, height: nextHeight } = measured[i];

      if (
        Number.isNaN(binding.lastTop) ||
        Math.abs(binding.lastTop - nextTop) >= 1 ||
        Math.abs(binding.lastHeight - nextHeight) >= 1
      ) {
        if (!Number.isNaN(binding.lastHeight) && Math.abs(binding.lastHeight - nextHeight) >= 16) {
          significantHeightChange = true;
        }
        binding.bandEl.style.top = `${nextTop}px`;
        binding.bandEl.style.height = `${nextHeight}px`;
        binding.lastTop = nextTop;
        binding.lastHeight = nextHeight;
      }

      if (!binding.bandEl.classList.contains('is-positioned')) {
        binding.bandEl.classList.add('is-positioned');
      }
    }

    return significantHeightChange;
  };

  const teardownMotion = () => {
    if (mm) {
      mm.revert();
      mm = null;
    }
    if (gsapCtx) {
      gsapCtx.revert();
      gsapCtx = null;
    }
    for (const { bandEl } of bindings) {
      bandEl.classList.remove('is-in-view');
    }
  };

  const setupMotion = () => {
    teardownMotion();
    syncBands();

    if (prefersReducedMotion()) {
      return;
    }

    // 1. Viewport visibility tracker per band (controls CSS clouds & pure-GPU CSS float!)
    // Also set CSS custom properties once for [data-ambient-float] (zero JS rAF tweens!)
    for (const { bandEl } of bindings) {
      const floatEls = bandEl.querySelectorAll<HTMLElement>('[data-ambient-float]');
      floatEls.forEach((el) => {
        const ampY = +(parseNumberAttr(el, 'data-float-y', 6) * 1.45).toFixed(1);
        const ampRot = +(parseNumberAttr(el, 'data-float-rot', 1) * 1.45).toFixed(2);
        const duration = +(parseNumberAttr(el, 'data-float-dur', 6) * 1.75).toFixed(2); // full yoyo cycle
        const delay = parseNumberAttr(el, 'data-float-delay', 0);
        el.style.setProperty('--float-y', `${ampY}px`);
        el.style.setProperty('--float-rot', `${ampRot}deg`);
        el.style.setProperty('--float-dur', `${duration}s`);
        el.style.setProperty('--float-delay', `${delay}s`);
      });
    }

    gsapCtx = gsap.context(() => {
      for (const { bandEl, targetEl } of bindings) {
        const setBandActive = (active: boolean) => {
          bandEl.classList.toggle('is-in-view', active);
        };

        const st = ScrollTrigger.create({
          trigger: targetEl,
          start: 'top bottom+=140',
          end: 'bottom top-=140',
          onEnter: () => setBandActive(true),
          onEnterBack: () => setBandActive(true),
          onLeave: () => setBandActive(false),
          onLeaveBack: () => setBandActive(false),
          onRefresh: (self) => setBandActive(self.isActive),
        });

        setBandActive(st.isActive);
      }
    }, rootEl);

    // 2. Desktop-only (>680px) scrubbed scroll parallax (hidden on <=680px in CSS!)
    mm = gsap.matchMedia();
    mm.add('(min-width: 681px)', () => {
      for (const { bandEl, targetEl } of bindings) {
        const parallaxEls = Array.from(
          bandEl.querySelectorAll<HTMLElement>('[data-ambient-parallax]'),
        );

        const getTravelScale = () => (window.innerWidth <= 900 ? 0.55 : 1);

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
              scrub: 0.7,
              invalidateOnRefresh: true,
            },
          };

          if (driftX !== 0) {
            fromVars.x = () => -driftX * getTravelScale();
            toVars.x = () => driftX * getTravelScale();
          }

          gsap.fromTo(el, fromVars, toVars);
        }
      }
    });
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
        scheduleScrollTriggerRefresh(120);
      }
    });
  };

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
      scheduleScrollTriggerRefresh(80);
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
