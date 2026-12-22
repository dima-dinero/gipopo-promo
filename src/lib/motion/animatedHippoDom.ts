import {
  HIPPO_RIG_ASPECT,
  drawAnimatedHippoPlane,
  isHippoRigReady,
  onHippoRigReady,
  preloadHippoRigAssets,
} from './hippoPlaneRig';
import { prefersReducedMotion } from './motionTokens';

let instanceCounter = 0;

function isFlightActorActive(actorEl: HTMLElement | null): boolean {
  if (!actorEl) return true;
  // Fast attribute check set by heroToStepsFlight.ts — ZERO getComputedStyle() forced reflows!
  if (actorEl.dataset.flightActive !== undefined) {
    return actorEl.dataset.flightActive === '1';
  }
  return actorEl.style.visibility !== 'hidden' && actorEl.style.opacity !== '0';
}

export function initAnimatedHippoRig(rootEl: HTMLElement): () => void {
  if (rootEl.dataset.hippoRigInitialized === '1') {
    return () => {};
  }
  rootEl.dataset.hippoRigInitialized = '1';

  const canvas = rootEl.querySelector<HTMLCanvasElement>('[data-hippo-rig-canvas]');
  if (!canvas) {
    return () => {};
  }
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    return () => {};
  }

  const fallbackImg = rootEl.querySelector<HTMLImageElement>('.gp-hippo-rig__fallback');
  const throttle = Number(canvas.dataset.throttle) || 1.0;
  const seedAttr = canvas.dataset.seed;
  const seed = seedAttr !== undefined && seedAttr !== '' ? Number(seedAttr) : instanceCounter++;
  const flightActorEl = rootEl.closest<HTMLElement>('[data-flight-actor]');
  const maxDpr = 1.5;

  let rafId = 0;
  let inViewport = false;
  let actorVisible = isFlightActorActive(flightActorEl);
  let modalLocked = document.documentElement.classList.contains('gp-scroll-locked');
  let logicalW = 0;
  let logicalH = 0;
  let dpr = 1;

  // Measure ONLY from ResizeObserver (entry.contentRect) or explicit init — NEVER inside rAF!
  const applyCanvasSize = (w: number, h: number): boolean => {
    const safeW = w;
    const safeH = h || w * HIPPO_RIG_ASPECT;
    if (safeW < 8 || safeH < 8) return false;

    const nextDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const pxW = Math.max(1, Math.round(safeW * nextDpr));
    const pxH = Math.max(1, Math.round(safeH * nextDpr));

    if (
      Math.abs(safeW - logicalW) >= 0.5 ||
      Math.abs(safeH - logicalH) >= 0.5 ||
      canvas.width !== pxW ||
      canvas.height !== pxH
    ) {
      logicalW = safeW;
      logicalH = safeH;
      dpr = nextDpr;
      canvas.width = pxW;
      canvas.height = pxH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return true;
  };

  const ensureInitialSize = (): boolean => {
    if (logicalW >= 8 && logicalH >= 8) return true;
    const w = rootEl.clientWidth;
    const h = rootEl.clientHeight || w * HIPPO_RIG_ASPECT;
    return applyCanvasSize(w, h);
  };

  const stopLoop = (): void => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const disableLiveCanvas = (): void => {
    stopLoop();
    rootEl.classList.remove('is-live');
    if (canvas.width > 0 && canvas.height > 0) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }
  };

  const shouldAnimate = (): boolean => {
    if (prefersReducedMotion()) return false;
    if (document.hidden || modalLocked) return false;
    if (!inViewport) return false;
    if (!actorVisible) return false;
    if (!isHippoRigReady()) return false;
    return true;
  };

  const renderFrame = (nowMs: number): void => {
    if (!shouldAnimate()) {
      rafId = 0;
      if (prefersReducedMotion()) {
        disableLiveCanvas();
      }
      return;
    }

    if (logicalW >= 8 && logicalH >= 8) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, logicalW, logicalH);
      drawAnimatedHippoPlane(ctx, {
        x: logicalW * 0.5,
        y: logicalH * 0.5,
        width: logicalW,
        height: logicalH,
        timeSec: nowMs * 0.001,
        throttle,
        seed,
        fallbackImage: fallbackImg,
        drawSoftShadow: false,
      });
      if (!rootEl.classList.contains('is-live')) {
        rootEl.classList.add('is-live');
      }
    }

    rafId = window.requestAnimationFrame(renderFrame);
  };

  const maybeStartLoop = (): void => {
    if (prefersReducedMotion()) {
      disableLiveCanvas();
      return;
    }
    if (!shouldAnimate()) {
      stopLoop();
      return;
    }
    ensureInitialSize();
    if (!rafId) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  const unsubReady = onHippoRigReady(() => {
    maybeStartLoop();
  });
  if (!prefersReducedMotion()) {
    void preloadHippoRigAssets();
  }

  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      inViewport = entry.isIntersecting;
      if (inViewport) {
        actorVisible = isFlightActorActive(flightActorEl);
        maybeStartLoop();
      } else {
        stopLoop();
      }
    },
    { rootMargin: '120px 220px', threshold: 0.01 },
  );
  intersectionObserver.observe(rootEl);

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (entry) {
      applyCanvasSize(entry.contentRect.width, entry.contentRect.height);
    }
    if (!rafId && shouldAnimate()) {
      maybeStartLoop();
    }
  });
  resizeObserver.observe(rootEl);

  // Observe ONLY `data-flight-active` attribute toggled on visible/hidden transitions (NEVER `style`!)
  let actorMutationObserver: MutationObserver | null = null;
  if (flightActorEl) {
    actorMutationObserver = new MutationObserver(() => {
      const nextVisible = isFlightActorActive(flightActorEl);
      if (nextVisible !== actorVisible) {
        actorVisible = nextVisible;
        if (actorVisible) {
          maybeStartLoop();
        } else {
          stopLoop();
        }
      }
    });
    actorMutationObserver.observe(flightActorEl, {
      attributes: true,
      attributeFilter: ['data-flight-active'],
    });
  }

  const onVisibilityChange = (): void => {
    if (document.hidden) {
      stopLoop();
    } else {
      maybeStartLoop();
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onScrollLock = (event: Event): void => {
    const custom = event as CustomEvent<{ locked?: boolean }>;
    modalLocked = Boolean(custom.detail?.locked);
    if (modalLocked) {
      stopLoop();
    } else {
      maybeStartLoop();
    }
  };
  window.addEventListener('gp:scroll-lock', onScrollLock);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (e: MediaQueryListEvent): void => {
    if (e.matches) {
      disableLiveCanvas();
    } else {
      void preloadHippoRigAssets();
      maybeStartLoop();
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  return () => {
    stopLoop();
    unsubReady();
    intersectionObserver.disconnect();
    resizeObserver.disconnect();
    actorMutationObserver?.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('gp:scroll-lock', onScrollLock);
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
  };
}

export function initAllAnimatedHippoRigs(): void {
  document.querySelectorAll<HTMLElement>('[data-hippo-rig]').forEach((el) => {
    initAnimatedHippoRig(el);
  });
}
