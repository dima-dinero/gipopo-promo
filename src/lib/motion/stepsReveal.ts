import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

const DESKTOP_MIN_WIDTH = 1021;

type RevealTarget = HTMLElement | SVGElement;

interface ResetSpec {
  y: number;
  scale: number;
}

/**
 * Zero-FOUC downward-only repeatable scroll-choreographed reveal + gentle off-screen-paused
 * ambient levitation for Block 2 (Steps, `#how-it-works`).
 * Plays smoothly on downward scroll (`onEnter`), stays visible when scrolling back UP,
 * and silently resets only when scrolled completely below the viewport (`onLeaveBack` at `top bottom`).
 */
export function initStepsReveal(): () => void {
  const stepsEl = document.querySelector<HTMLElement>('#how-it-works');
  if (!stepsEl) return () => {};

  const headerItems = Array.from(
    stepsEl.querySelectorAll<HTMLElement>('[data-steps-header]'),
  );
  const trajectoryEl = stepsEl.querySelector<SVGSVGElement>('[data-steps-trajectory]');
  const stationInners = Array.from(
    stepsEl.querySelectorAll<HTMLElement>('[data-steps-station]'),
  );
  const ctaItems = Array.from(
    stepsEl.querySelectorAll<HTMLElement>('[data-steps-cta]'),
  );
  const floatWraps = Array.from(
    stepsEl.querySelectorAll<HTMLElement>('[data-steps-float]'),
  );
  const stageEl = stepsEl.querySelector<HTMLElement>('.gp-steps__stage');
  const ctaWrapEl = stepsEl.querySelector<HTMLElement>('.gp-steps__cta-wrap');

  const allReveals: RevealTarget[] = [
    ...headerItems,
    ...(trajectoryEl ? [trajectoryEl] : []),
    ...stationInners,
    ...ctaItems,
  ];

  const revealImmediately = (els: RevealTarget[]) => {
    els.forEach((el) => {
      gsap.set(el, { autoAlpha: 1, x: 0, y: 0, scale: 1 });
      el.classList.add('is-revealed');
    });
  };

  if (prefersReducedMotion()) {
    revealImmediately(allReveals);
    return () => {};
  }

  let ctx: gsap.Context | null = null;
  let floatTweens: gsap.core.Tween[] = [];
  let floatsStarted = false;
  let isSectionInView = false;

  const pauseAmbientFloat = () => {
    floatTweens.forEach((t) => t.pause());
  };

  const startAmbientFloat = () => {
    if (prefersReducedMotion()) return;
    if (!floatsStarted) {
      floatsStarted = true;

      floatWraps.forEach((wrap, idx) => {
        const amp = idx === 1 ? -7 : -6;
        const dur = 3.2 + idx * 0.35;
        const delay = idx * 0.42;

        floatTweens.push(
          gsap.to(wrap, {
            y: amp,
            rotation: idx === 1 ? -1.1 : 1.1,
            duration: dur,
            delay,
            ease: MOTION_EASE.drift,
            yoyo: true,
            repeat: -1,
            paused: !isSectionInView,
          }),
        );
      });
      return;
    }

    if (isSectionInView) {
      floatTweens.forEach((t) => t.play());
    }
  };

  const resetGroupHidden = (els: RevealTarget[], spec: ResetSpec) => {
    gsap.killTweensOf(els);
    els.forEach((el) => el.classList.remove('is-revealed'));
    gsap.set(els, {
      autoAlpha: 0,
      y: spec.y,
      scale: spec.scale,
    });
  };

  const playGroupReveal = (
    els: RevealTarget[],
    stagger: number,
    delay: number,
    onDone?: () => void,
  ) => {
    gsap.killTweensOf(els);
    gsap.to(els, {
      autoAlpha: 1,
      y: 0,
      scale: 1,
      duration: MOTION_DUR.enter,
      delay,
      stagger,
      ease: MOTION_EASE.enter,
      overwrite: 'auto',
      onComplete: () => {
        els.forEach((el) => el.classList.add('is-revealed'));
        onDone?.();
      },
    });
  };

  /**
   * Downward-only repeatable ScrollTrigger contract:
   * - Plays smoothly when scrolling DOWN into view (`onEnter`).
   * - Stays visible when scrolling past or scrolling back UP (zero upward re-animation).
   * - Silently resets ONLY when scrolled completely below the viewport (`onLeaveBack` at `top bottom`)
   *   so the next downward scroll replays the reveal cleanly.
   */
  const bindRepeatableGroup = (
    els: RevealTarget[],
    triggerEl: HTMLElement,
    start: string,
    stagger: number,
    resetSpec: ResetSpec,
    onDone?: () => void,
    delay = 0,
  ) => {
    if (els.length === 0) return;

    let isRevealed = false;

    const triggerEnter = () => {
      if (isRevealed) return;
      isRevealed = true;
      playGroupReveal(els, stagger, delay, onDone);
    };

    const triggerReset = () => {
      if (!isRevealed) return;
      isRevealed = false;
      resetGroupHidden(els, resetSpec);
    };

    ScrollTrigger.create({
      trigger: triggerEl,
      start,
      onEnter: triggerEnter,
    });

    ScrollTrigger.create({
      trigger: triggerEl,
      start: 'top bottom',
      onLeaveBack: triggerReset,
    });

    // If page loaded already inside OR below this trigger, ensure visible immediately
    // so scrolling UP never encounters hidden content or replays animations.
    const rect = triggerEl.getBoundingClientRect();
    if (rect.bottom <= 0) {
      isRevealed = true;
      revealImmediately(els);
      onDone?.();
    } else if (rect.top < window.innerHeight * 0.85) {
      triggerEnter();
    }
  };

  ctx = gsap.context(() => {
    // Pause ambient levitation cleanly whenever Block 2 is scrolled off-screen
    const stepsRect = stepsEl.getBoundingClientRect();
    isSectionInView = stepsRect.top < window.innerHeight && stepsRect.bottom > 0;

    ScrollTrigger.create({
      trigger: stepsEl,
      start: 'top bottom',
      end: 'bottom top',
      onEnter: () => {
        isSectionInView = true;
        if (floatsStarted) floatTweens.forEach((t) => t.play());
      },
      onEnterBack: () => {
        isSectionInView = true;
        if (floatsStarted) floatTweens.forEach((t) => t.play());
      },
      onLeave: () => {
        isSectionInView = false;
        pauseAmbientFloat();
      },
      onLeaveBack: () => {
        isSectionInView = false;
        pauseAmbientFloat();
      },
    });

    // 1. Header glides in cleanly on downward scroll into Block 2
    const headerTrigger = stepsEl.querySelector<HTMLElement>('.gp-section-header') ?? stepsEl;
    bindRepeatableGroup(
      headerItems,
      headerTrigger,
      'top 78%',
      MOTION_STAGGER.base,
      { y: 14, scale: 1 },
    );

    // 2. Stations 01 -> 02 -> 03 + trajectory SVG (synced Zero-FOUC fade)
    if (window.innerWidth >= DESKTOP_MIN_WIDTH && stageEl) {
      bindRepeatableGroup(
        stationInners,
        stageEl,
        'top 74%',
        MOTION_STAGGER.relaxed,
        { y: 18, scale: 0.96 },
        startAmbientFloat,
      );
      if (trajectoryEl) {
        bindRepeatableGroup(
          [trajectoryEl],
          stageEl,
          'top 74%',
          0,
          { y: 0, scale: 1 },
          undefined,
          0.12,
        );
      }
    } else {
      stationInners.forEach((inner, idx) => {
        bindRepeatableGroup(
          [inner],
          inner,
          'top 78%',
          0,
          { y: 18, scale: 0.96 },
          idx === 0 ? startAmbientFloat : undefined,
        );
      });
      if (trajectoryEl && stageEl) {
        bindRepeatableGroup(
          [trajectoryEl],
          stageEl,
          'top 78%',
          0,
          { y: 0, scale: 1 },
        );
      }
    }

    // 3. Bottom CTA + legal footnote replay smoothly below the route
    if (ctaWrapEl) {
      bindRepeatableGroup(
        ctaItems,
        ctaWrapEl,
        'top 84%',
        MOTION_STAGGER.base,
        { y: 14, scale: 1 },
      );
    } else {
      revealImmediately(ctaItems);
    }
  }, stepsEl);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      floatTweens.forEach((t) => t.kill());
      floatTweens = [];
      floatsStarted = false;
      if (floatWraps.length > 0) {
        gsap.set(floatWraps, { clearProps: 'transform' });
      }
      ctx?.revert();
      ctx = null;
      revealImmediately(allReveals);
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  return () => {
    floatTweens.forEach((t) => t.kill());
    floatTweens = [];
    if (floatWraps.length > 0) {
      gsap.set(floatWraps, { clearProps: 'transform' });
    }
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    ctx?.revert();
    ctx = null;
  };
}
