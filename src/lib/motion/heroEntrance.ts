import gsap from 'gsap';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

/**
 * Orchestrates the synchronized Zero-FOUC entrance of the Navbar & Hero (~1.05s total)
 * followed by continuous weightless levitation for the Hippo Plane,
 * Winged Spoon, and Sochi Park Ticket.
 */
export function initHeroEntrance(): () => void {
  const heroEl = document.querySelector<HTMLElement>('#hero');
  if (!heroEl) return () => {};

  const navIslands = Array.from(document.querySelectorAll<HTMLElement>('[data-hero-nav]'));
  const sunEl = heroEl.querySelector<HTMLElement>('[data-hero-sun]');
  const copyLines = Array.from(heroEl.querySelectorAll<HTMLElement>('[data-hero-copy]'));
  const planeRevealEl = heroEl.querySelector<HTMLElement>('[data-hero-plane]');
  const leftFlankEl = heroEl.querySelector<HTMLElement>('[data-hero-flank="left"]');
  const rightFlankEl = heroEl.querySelector<HTMLElement>('[data-hero-flank="right"]');
  const shelfItems = Array.from(heroEl.querySelectorAll<HTMLElement>('[data-hero-shelf]'));

  const planeFloatEl = heroEl.querySelector<HTMLElement>('[data-hero-float="plane"]');
  const spoonFloatEl = heroEl.querySelector<HTMLElement>('[data-hero-float="spoon"]');
  const ticketFloatEl = heroEl.querySelector<HTMLElement>('[data-hero-float="ticket"]');

  const allReveals: HTMLElement[] = [
    ...navIslands,
    ...(sunEl ? [sunEl] : []),
    ...copyLines,
    ...(planeRevealEl ? [planeRevealEl] : []),
    ...(leftFlankEl ? [leftFlankEl] : []),
    ...(rightFlankEl ? [rightFlankEl] : []),
    ...shelfItems,
  ];

  const markRevealed = (els: HTMLElement[]) => {
    els.forEach((el) => el.classList.add('is-revealed'));
  };

  if (prefersReducedMotion()) {
    allReveals.forEach((el) => {
      el.style.opacity = '1';
      el.style.visibility = 'visible';
      el.style.transform = 'none';
      el.classList.add('is-revealed');
    });
    return () => {};
  }

  let floatTweens: gsap.core.Tween[] = [];
  let ctx: gsap.Context | null = null;
  let rafId = 0;

  const startAmbientFloat = () => {
    if (prefersReducedMotion()) return;

    if (planeFloatEl) {
      floatTweens.push(
        gsap.to(planeFloatEl, {
          y: -8,
          rotation: 1.25,
          duration: 3.4,
          ease: MOTION_EASE.drift,
          yoyo: true,
          repeat: -1,
        }),
      );
    }

    if (spoonFloatEl) {
      floatTweens.push(
        gsap.to(spoonFloatEl, {
          y: -9,
          x: 3.5,
          rotation: 2.0,
          duration: 3.0,
          delay: 0.25,
          ease: MOTION_EASE.drift,
          yoyo: true,
          repeat: -1,
        }),
      );
    }

    if (ticketFloatEl) {
      floatTweens.push(
        gsap.to(ticketFloatEl, {
          y: -7,
          x: -3,
          rotation: -1.25,
          duration: 3.8,
          delay: 0.45,
          ease: MOTION_EASE.drift,
          yoyo: true,
          repeat: -1,
        }),
      );
    }
  };

  const runTimeline = () => {
    ctx = gsap.context(() => {
      const tl = gsap.timeline({
        delay: 0.04,
        defaults: {
          ease: MOTION_EASE.enter,
          overwrite: 'auto',
        },
        onComplete: () => {
          markRevealed(allReveals);
          if (navIslands.length > 0) {
            gsap.set(navIslands, { clearProps: 'transform' });
          }
        },
      });

      // 0.00s — Sunlit halo & modular navbar islands open smoothly together
      if (sunEl) {
        tl.to(
          sunEl,
          {
            autoAlpha: 1,
            scale: 1,
            duration: MOTION_DUR.hero,
            ease: MOTION_EASE.flight,
          },
          0,
        );
      }

      if (navIslands.length > 0) {
        tl.to(
          navIslands,
          {
            autoAlpha: 1,
            y: 0,
            duration: MOTION_DUR.slow,
            stagger: MOTION_STAGGER.tight,
          },
          0.02,
        );
      }

      // 0.07s — Title lines + subtitle lift smoothly into place
      if (copyLines.length > 0) {
        tl.to(
          copyLines,
          {
            autoAlpha: 1,
            y: 0,
            duration: MOTION_DUR.enter,
            stagger: MOTION_STAGGER.base,
          },
          0.07,
        );
      }

      // 0.14s — Center Hippo Pilot glides smoothly onto stage
      if (planeRevealEl) {
        tl.to(
          planeRevealEl,
          {
            autoAlpha: 1,
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            duration: MOTION_DUR.hero,
            ease: MOTION_EASE.flight,
          },
          0.14,
        );
      }

      // 0.24s — Winged Spoon (left) & Sochi Park Ticket (right) join smoothly
      if (leftFlankEl) {
        tl.to(
          leftFlankEl,
          {
            autoAlpha: 1,
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            duration: MOTION_DUR.enter,
            ease: MOTION_EASE.flight,
          },
          0.24,
        );
      }

      if (rightFlankEl) {
        tl.to(
          rightFlankEl,
          {
            autoAlpha: 1,
            x: 0,
            y: 0,
            rotation: 0,
            scale: 1,
            duration: MOTION_DUR.enter,
            ease: MOTION_EASE.flight,
          },
          0.28,
        );
      }

      // 0.36s — Retail strip & primary "Зарегистрировать чек" CTA
      if (shelfItems.length > 0) {
        tl.to(
          shelfItems,
          {
            autoAlpha: 1,
            y: 0,
            duration: MOTION_DUR.enter,
            stagger: MOTION_STAGGER.base,
          },
          0.36,
        );
      }

      // Start seamless buoyant levitation right as the Hero elements settle (~0.94s)
      tl.add(startAmbientFloat, 0.94);
    });
  };

  rafId = window.requestAnimationFrame(runTimeline);

  const floatTargets = [planeFloatEl, spoonFloatEl, ticketFloatEl].filter(
    (el): el is HTMLElement => el !== null,
  );

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    if (e.matches) {
      window.cancelAnimationFrame(rafId);
      floatTweens.forEach((t) => t.kill());
      floatTweens = [];
      if (floatTargets.length > 0) {
        gsap.set(floatTargets, { clearProps: 'transform' });
      }
      ctx?.revert();
      allReveals.forEach((el) => {
        el.style.opacity = '1';
        el.style.visibility = 'visible';
        el.style.transform = '';
        el.classList.add('is-revealed');
      });
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  return () => {
    window.cancelAnimationFrame(rafId);
    floatTweens.forEach((t) => t.kill());
    floatTweens = [];
    if (floatTargets.length > 0) {
      gsap.set(floatTargets, { clearProps: 'transform' });
    }
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    ctx?.revert();
  };
}
