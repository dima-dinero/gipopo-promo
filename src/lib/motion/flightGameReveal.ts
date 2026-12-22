import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

const FLOAT_PRESETS: Record<
  string,
  { y: number; x: number; rotation: number; duration: number; delay: number }
> = {
  spoon: { y: -8, x: 2.5, rotation: 2.2, duration: 3.1, delay: 0.1 },
  jar: { y: -6.5, x: -2, rotation: -1.8, duration: 3.6, delay: 0.45 },
};

/**
 * Zero-FOUC scroll-triggered entrance & asynchronous weightless levitation
 * for Block 3 (FlightGame — `#flight-board`) and the 3D corner accents on
 * its frosted ready card.
 *
 * Strictly isolates transform layers:
 * - Outer `.gp-game__accent` handles static positioning around the card rim.
 * - Middle `[data-reveal]` runs the one-shot entrance glide.
 * - Inner `[data-flight-float]` runs continuous `sine.inOut` levitation.
 * - Innermost `<img>` keeps static resting tilt & drop-shadow.
 */
export function initFlightGameReveal(rootEl?: HTMLElement | null): () => void {
  const sectionEl =
    rootEl ?? document.querySelector<HTMLElement>('#flight-board');
  if (!sectionEl) return () => {};

  if (sectionEl.dataset.flightRevealInitialized === '1') {
    return () => {};
  }
  sectionEl.dataset.flightRevealInitialized = '1';

  const cardEl = sectionEl.querySelector<HTMLElement>('[data-flight-reveal="card"]');
  const copyEls = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-flight-reveal="copy"]'),
  );
  const ctaEls = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-flight-reveal="cta"]'),
  );
  const accentEls = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-flight-reveal="accent"]'),
  );
  const floatEls = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-flight-float]'),
  );

  const allReveals: HTMLElement[] = [
    ...(cardEl ? [cardEl] : []),
    ...copyEls,
    ...ctaEls,
    ...accentEls,
  ];

  const markRevealed = () => {
    allReveals.forEach((el) => el.classList.add('is-revealed'));
  };

  let entranceTl: gsap.core.Timeline | null = null;
  let floatTweens: gsap.core.Tween[] = [];
  let floatsStarted = false;
  let hasTriggered = false;
  let hasCompleted = false;
  let inViewport = true;

  const revealImmediately = () => {
    entranceTl?.kill();
    entranceTl = null;
    allReveals.forEach((el) => {
      gsap.set(el, { autoAlpha: 1, x: 0, y: 0, rotation: 0, scale: 1 });
    });
    markRevealed();
    hasTriggered = true;
    hasCompleted = true;
  };

  const pauseFloats = () => {
    floatTweens.forEach((t) => t.pause());
  };

  const resumeFloats = () => {
    if (prefersReducedMotion()) return;
    if (sectionEl.dataset.arcadeState !== 'ready' || !inViewport) return;
    if (!floatsStarted) {
      startAmbientFloat();
      return;
    }
    floatTweens.forEach((t) => t.resume());
  };

  const startAmbientFloat = () => {
    if (floatsStarted || prefersReducedMotion()) return;
    floatsStarted = true;

    floatEls.forEach((el, idx) => {
      const key = el.dataset.flightFloat ?? '';
      const preset = FLOAT_PRESETS[key] ?? {
        y: -6.5,
        x: idx % 2 === 0 ? 2 : -2,
        rotation: idx % 2 === 0 ? 1.8 : -1.8,
        duration: 3.3 + idx * 0.35,
        delay: idx * 0.3,
      };

      const tween = gsap.to(el, {
        y: preset.y,
        x: preset.x,
        rotation: preset.rotation,
        duration: preset.duration,
        delay: preset.delay,
        ease: MOTION_EASE.drift,
        yoyo: true,
        repeat: -1,
        paused: sectionEl.dataset.arcadeState !== 'ready' || !inViewport,
      });
      floatTweens.push(tween);
    });
  };

  if (prefersReducedMotion()) {
    revealImmediately();
    return () => {};
  }

  let trigger: ScrollTrigger | null = null;
  let rearmTrigger: ScrollTrigger | null = null;

  const resetHiddenForReplay = () => {
    if (sectionEl.dataset.arcadeState !== 'ready' || prefersReducedMotion()) return;
    entranceTl?.kill();
    entranceTl = null;
    pauseFloats();
    hasTriggered = false;
    hasCompleted = false;
    allReveals.forEach((el) => el.classList.remove('is-revealed'));
    if (cardEl) gsap.set(cardEl, { autoAlpha: 0, y: 22, scale: 0.96 });
    if (copyEls.length > 0) gsap.set(copyEls, { autoAlpha: 0, y: 14 });
    if (ctaEls.length > 0) gsap.set(ctaEls, { autoAlpha: 0, y: 14 });
    if (accentEls.length > 0) {
      gsap.set(accentEls, { autoAlpha: 0, x: 18, y: 10, rotation: 3, scale: 0.96 });
    }
  };

  const playEntrance = () => {
    if (hasTriggered) return;
    hasTriggered = true;

    if (sectionEl.dataset.arcadeState !== 'ready') {
      revealImmediately();
      return;
    }

    entranceTl = gsap.timeline({
      defaults: {
        ease: MOTION_EASE.enter,
        overwrite: 'auto',
      },
      onComplete: () => {
        markRevealed();
        hasCompleted = true;
        entranceTl = null;
        resumeFloats();
      },
    });

    // 0.00s — Frosted cloud-glass ready card glides cleanly into position
    if (cardEl) {
      entranceTl.to(
        cardEl,
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: MOTION_DUR.enter,
        },
        0,
      );
    }

    // 0.10s — Heading & subtitle lift smoothly inside the card
    if (copyEls.length > 0) {
      entranceTl.to(
        copyEls,
        {
          autoAlpha: 1,
          y: 0,
          duration: MOTION_DUR.enter,
          stagger: MOTION_STAGGER.base,
        },
        0.1,
      );
    }

    // 0.20s — Primary CTA button follows cleanly
    if (ctaEls.length > 0) {
      entranceTl.to(
        ctaEls,
        {
          autoAlpha: 1,
          y: 0,
          duration: MOTION_DUR.enter,
        },
        0.2,
      );
    }

    // 0.24s — 3D corner accents glide softly onto the card rim right behind it
    if (accentEls.length > 0) {
      entranceTl.to(
        accentEls,
        {
          autoAlpha: 1,
          x: 0,
          y: 0,
          rotation: 0,
          scale: 1,
          duration: MOTION_DUR.enter,
          stagger: MOTION_STAGGER.relaxed,
          ease: MOTION_EASE.flight,
        },
        0.24,
      );
    }
  };

  // Downward-only repeatable entrance synced with Block 3's Hippo Pilot arrival:
  // plays on downward scroll (`onEnter`), stays visible when scrolling back UP,
  // and silently resets only when scrolled completely below viewport (`onLeaveBack`).
  trigger = ScrollTrigger.create({
    trigger: sectionEl,
    start: 'top 72%',
    onEnter: () => playEntrance(),
  });

  rearmTrigger = ScrollTrigger.create({
    trigger: sectionEl,
    start: 'top bottom',
    onLeaveBack: () => resetHiddenForReplay(),
  });

  // Handle page reload already scrolled into or past Block 3
  const initialRect = sectionEl.getBoundingClientRect();
  if (initialRect.bottom <= 0) {
    revealImmediately();
    startAmbientFloat();
  } else if (initialRect.top <= window.innerHeight * 0.72) {
    playEntrance();
  }

  // Pause levitation when Block 3 is offscreen to stay lightweight
  const intersectionObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      inViewport = entry.isIntersecting;
      if (inViewport) {
        if (hasCompleted && sectionEl.dataset.arcadeState === 'ready') {
          resumeFloats();
        }
      } else {
        pauseFloats();
      }
    },
    { threshold: 0.02 },
  );
  intersectionObserver.observe(sectionEl);

  // Guarantee ready card & 3D accents are always visible (opacity: 1) when
  // returning from gameplay ("Стоп" / replay / finish), and pause floats during flight.
  let prevState = sectionEl.dataset.arcadeState ?? 'ready';
  const stateObserver = new MutationObserver(() => {
    const nextState = sectionEl.dataset.arcadeState ?? 'ready';
    if (nextState === prevState) return;
    const wasState = prevState;
    prevState = nextState;

    if (nextState !== 'ready') {
      pauseFloats();
      if (!hasCompleted) {
        revealImmediately();
      }
    } else if (wasState !== 'ready') {
      revealImmediately();
      resumeFloats();
    }
  });
  stateObserver.observe(sectionEl, {
    attributes: true,
    attributeFilter: ['data-arcade-state'],
  });

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      trigger?.kill();
      trigger = null;
      rearmTrigger?.kill();
      rearmTrigger = null;
      floatTweens.forEach((t) => t.kill());
      floatTweens = [];
      floatsStarted = false;
      floatEls.forEach((el) => gsap.set(el, { clearProps: 'transform' }));
      revealImmediately();
    } else if (hasCompleted && sectionEl.dataset.arcadeState === 'ready' && inViewport) {
      startAmbientFloat();
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  return () => {
    trigger?.kill();
    trigger = null;
    rearmTrigger?.kill();
    rearmTrigger = null;
    entranceTl?.kill();
    entranceTl = null;
    floatTweens.forEach((t) => t.kill());
    floatTweens = [];
    intersectionObserver.disconnect();
    stateObserver.disconnect();
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
  };
}
