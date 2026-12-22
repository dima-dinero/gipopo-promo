import { ScrollTrigger } from 'gsap/ScrollTrigger';

/**
 * Centralized Motion System Tokens (Single Source of Truth for GSAP)
 * Strictly synced with CSS custom properties in `src/styles/tokens.css`
 * and documented in `docs/MOTION_SYSTEM.md`.
 */

export const MOTION_DUR = {
  fast: 0.18,   // --dur-fast: 180ms
  base: 0.32,   // --dur-base: 320ms
  slow: 0.55,   // --dur-slow: 550ms
  enter: 0.62,  // --dur-enter: 620ms
  hero: 0.78,   // --dur-hero: 780ms
} as const;

export const MOTION_EASE = {
  /** Primary entrance: smooth, responsive glide with soft deceleration (no snap, no lag) */
  enter: 'power2.out',
  /** 3D Hero arrival: airy soft landing */
  flight: 'power2.out',
  /** Atmospheric clouds, levitation, scroll-scrubbed drift */
  drift: 'sine.inOut',
  /** Smooth scroll exit curve */
  exit: 'sine.inOut',
} as const;

export const MOTION_STAGGER = {
  tight: 0.05,
  base: 0.07,
  relaxed: 0.1,
} as const;

let reducedMotionQuery: MediaQueryList | null = null;
let cachedReducedMotion = false;

function ensureReducedMotionCache(): void {
  if (reducedMotionQuery || typeof window === 'undefined' || !window.matchMedia) return;
  reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  cachedReducedMotion = reducedMotionQuery.matches;
  reducedMotionQuery.addEventListener('change', (e) => {
    cachedReducedMotion = e.matches;
  });
}

/**
 * Cached check for prefers-reduced-motion (zero repeated matchMedia allocations in hot rAF loops).
 */
export function prefersReducedMotion(): boolean {
  ensureReducedMotionCache();
  return cachedReducedMotion;
}

/**
 * Shared debounced ScrollTrigger.refresh() that NEVER fires mid-scroll
 * (defers until scrolling has been idle for >= 180ms so active scroll never freezes!).
 */
let sharedRefreshTimer: number | null = null;
let lastScrollEventMs = 0;
let scrollTrackerBound = false;

function ensureScrollTracker(): void {
  if (scrollTrackerBound || typeof window === 'undefined') return;
  scrollTrackerBound = true;
  window.addEventListener(
    'scroll',
    () => {
      lastScrollEventMs = performance.now();
    },
    { passive: true },
  );
}

export function scheduleScrollTriggerRefresh(delayMs = 150): void {
  if (typeof window === 'undefined') return;
  ensureScrollTracker();
  if (sharedRefreshTimer !== null) {
    window.clearTimeout(sharedRefreshTimer);
  }
  const run = () => {
    sharedRefreshTimer = null;
    if (prefersReducedMotion()) return;
    const sinceScroll = performance.now() - lastScrollEventMs;
    if (sinceScroll < 180) {
      sharedRefreshTimer = window.setTimeout(run, 180 - sinceScroll + 20);
      return;
    }
    ScrollTrigger.refresh();
  };
  sharedRefreshTimer = window.setTimeout(run, delayMs);
}
