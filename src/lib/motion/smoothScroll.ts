import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefersReducedMotion } from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

let activeLenis: Lenis | null = null;

export function getLenis(): Lenis | null {
  return activeLenis;
}

/**
 * Global Lenis Smooth Scroll synced cleanly to GSAP's ticker & ScrollTrigger.
 * Gives the entire sky-journey landing page an airy, weightless scroll feel
 * while respecting `prefers-reduced-motion: reduce` and modal scroll locks.
 */
export function initSmoothScroll(): () => void {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let tickFn: ((time: number) => void) | null = null;

  const destroy = () => {
    if (tickFn) {
      gsap.ticker.remove(tickFn);
      tickFn = null;
    }
    if (activeLenis) {
      activeLenis.destroy();
      activeLenis = null;
    }
  };

  const mount = () => {
    destroy();
    if (prefersReducedMotion()) return;

    const lenis = new Lenis({
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      autoRaf: false,
    });

    activeLenis = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    tickFn = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(tickFn);
    gsap.ticker.lagSmoothing(0);
  };

  // Smooth anchor scrolling for navbar & internal hash links
  const handleAnchorClick = (event: MouseEvent) => {
    if (!activeLenis) return;
    const target = event.target as HTMLElement | null;
    const link = target?.closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;

    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;

    const section = document.querySelector<HTMLElement>(hash);
    if (!section) return;

    event.preventDefault();
    activeLenis.scrollTo(section, {
      offset: -96,
      duration: 1.3,
    });
  };

  // Allow modals to pause/resume Lenis cleanly (with native fallback under reduced motion)
  const handleScrollLock = (event: Event) => {
    const custom = event as CustomEvent<{ locked?: boolean }>;
    const locked = Boolean(custom.detail?.locked);
    if (activeLenis) {
      if (locked) {
        activeLenis.stop();
      } else {
        activeLenis.start();
      }
      document.documentElement.classList.remove('gp-scroll-locked');
    } else {
      document.documentElement.classList.toggle('gp-scroll-locked', locked);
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
