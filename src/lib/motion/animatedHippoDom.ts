import {
  HIPPO_RIG_ASPECT,
  drawAnimatedHippoPlane,
  isHippoRigReady,
  onHippoRigReady,
  preloadHippoRigAssets,
} from './hippoPlaneRig';
import { prefersReducedMotion } from './motionTokens';

let instanceCounter = 0;

function isFlightActorHidden(actorEl: HTMLElement | null): boolean {
  if (!actorEl) return false;
  if (actorEl.style.visibility === 'hidden' || actorEl.style.opacity === '0') {
    return true;
  }
  const style = window.getComputedStyle(actorEl);
  return style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity) <= 0.005;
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
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return () => {};
  }

  const fallbackImg = rootEl.querySelector<HTMLImageElement>('.gp-hippo-rig__fallback');
  const throttle = Number(canvas.dataset.throttle) || 1.0;
  const seedAttr = canvas.dataset.seed;
  const seed = seedAttr !== undefined && seedAttr !== '' ? Number(seedAttr) : instanceCounter++;
  const flightActorEl = rootEl.closest<HTMLElement>('[data-flight-actor]');

  let rafId = 0;
  let inViewport = false;
  let actorVisible = !isFlightActorHidden(flightActorEl);
  let logicalW = 0;
  let logicalH = 0;
  let dpr = 1;

  const syncCanvasSize = (): boolean => {
    const rect = rootEl.getBoundingClientRect();
    const w = rootEl.clientWidth || rect.width;
    const h = rootEl.clientHeight || rect.height || w * HIPPO_RIG_ASPECT;
    if (w < 8 || h < 8) {
      return false;
    }

    const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
    const pxW = Math.max(1, Math.round(w * nextDpr));
    const pxH = Math.max(1, Math.round(h * nextDpr));

    if (
      Math.abs(w - logicalW) >= 0.5 ||
      Math.abs(h - logicalH) >= 0.5 ||
      canvas.width !== pxW ||
      canvas.height !== pxH
    ) {
      logicalW = w;
      logicalH = h;
      dpr = nextDpr;
      canvas.width = pxW;
      canvas.height = pxH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    return true;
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
    if (document.hidden) return false;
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

    if (syncCanvasSize()) {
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
    if (!rafId) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  };

  // Preload rig assets immediately when motion is enabled
  const unsubReady = onHippoRigReady(() => {
    maybeStartLoop();
  });
  if (!prefersReducedMotion()) {
    void preloadHippoRigAssets();
  }

  // Pause automatically when off-screen (generous horizontal margin so the scroll-scrubbed
  // flight actor is already animating before its nose enters from off-screen left)
  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      inViewport = entry.isIntersecting;
      if (inViewport) {
        actorVisible = !isFlightActorHidden(flightActorEl);
        maybeStartLoop();
      } else {
        stopLoop();
      }
    },
    { rootMargin: '120px 220px', threshold: 0.01 },
  );
  intersectionObserver.observe(rootEl);

  // Sync pixel buffer cleanly on responsive resize without wiping an active frame mid-paint
  const resizeObserver = new ResizeObserver(() => {
    if (!rafId && shouldAnimate()) {
      maybeStartLoop();
    }
  });
  resizeObserver.observe(rootEl);

  // If mounted inside the scroll-scrubbed flight actor, pause RAF whenever actor is parked/hidden
  let actorMutationObserver: MutationObserver | null = null;
  if (flightActorEl) {
    actorMutationObserver = new MutationObserver(() => {
      const nextVisible = !isFlightActorHidden(flightActorEl);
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
      attributeFilter: ['style', 'class'],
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
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
  };
}

export function initAllAnimatedHippoRigs(): void {
  document.querySelectorAll<HTMLElement>('[data-hippo-rig]').forEach((el) => {
    initAnimatedHippoRig(el);
  });
}
