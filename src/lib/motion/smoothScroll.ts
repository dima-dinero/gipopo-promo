import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

let activeLenis: Lenis | null = null;

export function getLenis(): Lenis | null {
  return activeLenis;
}

function isTouchPrimaryDevice(): boolean {
  return (
    window.matchMedia('(pointer: coarse)').matches &&
    !window.matchMedia('(hover: hover)').matches
  );
}

/**
 * Global Lenis Smooth Scroll synced cleanly to GSAP's ticker & ScrollTrigger.
 * - Skipped on touch-only/mobile devices where native inertial scroll is already hardware-composited.
 * - Sleeps the GSAP ticker callback automatically when stationary (zero idle CPU burn).
 */
export function initSmoothScroll(): () => void {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let tickFn: ((time: number) => void) | null = null;
  let tickerActive = false;
  let lastActivityMs = 0;

  const sleepTicker = () => {
    if (tickerActive && tickFn) {
      gsap.ticker.remove(tickFn);
      tickerActive = false;
    }
  };

  const wakeTicker = () => {
    if (!activeLenis || !tickFn) return;
    lastActivityMs = performance.now();
    if (!tickerActive) {
      tickerActive = true;
      gsap.ticker.add(tickFn);
    }
  };

  const destroy = () => {
    sleepTicker();
    tickFn = null;
    if (activeLenis) {
      activeLenis.destroy();
      activeLenis = null;
    }
    window.removeEventListener('wheel', wakeTicker);
    window.removeEventListener('scroll', wakeTicker);
    window.removeEventListener('keydown', wakeTicker);
    window.removeEventListener('mousedown', wakeTicker);
  };

  const mount = () => {
    destroy();
    if (prefersReducedMotion() || isTouchPrimaryDevice()) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.92,
      touchMultiplier: 1.4,
      autoRaf: false,
    });

    activeLenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);

    tickFn = (time: number) => {
      lenis.raf(time * 1000);
      // Put ticker back to sleep once Lenis finishes coasting (>240ms idle)
      if (!lenis.isScrolling && performance.now() - lastActivityMs > 240) {
        sleepTicker();
      }
    };

    gsap.ticker.lagSmoothing(500, 33);

    window.addEventListener('wheel', wakeTicker, { passive: true });
    window.addEventListener('scroll', wakeTicker, { passive: true });
    window.addEventListener('keydown', wakeTicker, { passive: true });
    window.addEventListener('mousedown', wakeTicker, { passive: true });
  };

  const handleAnchorClick = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    const link = target?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;

    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;

    const section = document.querySelector<HTMLElement>(hash);
    if (!section) return;

    if (activeLenis) {
      event.preventDefault();
      wakeTicker();
      activeLenis.scrollTo(section, {
        offset: -96,
        duration: 1.2,
      });
    }
  };

  const handleScrollLock = (event: Event) => {
    const custom = event as CustomEvent<{ locked?: boolean }>;
    const locked = Boolean(custom.detail?.locked);
    document.documentElement.classList.toggle('gp-scroll-locked', locked);
    if (activeLenis) {
      if (locked) {
        activeLenis.stop();
        sleepTicker();
      } else {
        activeLenis.start();
      }
    }
  };

  const handleReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      destroy();
    } else {
      mount();
      ScrollTrigger.refresh();
    }
  };

  document.addEventListener('click', handleAnchorClick);
  window.addEventListener('gp:scroll-lock', handleScrollLock);
  reducedMotionQuery.addEventListener('change', handleReducedMotionChange);

  mount();

  return () => {
    document.removeEventListener('click', handleAnchorClick);
    window.removeEventListener('gp:scroll-lock', handleScrollLock);
    reducedMotionQuery.removeEventListener('change', handleReducedMotionChange);
    document.documentElement.classList.remove('gp-scroll-locked');
    destroy();
  };
}
