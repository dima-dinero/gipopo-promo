import gsap from 'gsap';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

/**
 * Orchestrates the synchronized Zero-FOUC entrance of the Navbar & Hero (~1.05s total)
 * followed by expressive yet airy offscreen-paused levitation for the Hippo Plane,
 * Winged Spoon, and Sochi Park Ticket, plus offscreen CSS cloud pausing.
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

  let ctx: gsap.Context | null = null;
  let rafId = 0;
  let isHeroInView = true;
  let isModalLocked = document.documentElement.classList.contains('gp-scroll-locked');

  const syncHeroAmbientPlayback = () => {
    const active = isHeroInView && !document.hidden && !isModalLocked && !prefersReducedMotion();
    heroEl.classList.toggle('is-offscreen', !active);
  };

  const startAmbientFloat = () => {
    if (prefersReducedMotion()) return;
    heroEl.classList.add('is-floating');
    syncHeroAmbientPlayback();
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

      tl.add(startAmbientFloat, 0.94);
    });
  };

  // Pause Hero's 3 GSAP floats + 6 CSS clouds automatically whenever #hero leaves the viewport!
  const heroObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      if (!entry) return;
      isHeroInView = entry.isIntersecting;
      syncHeroAmbientPlayback();
    },
    { rootMargin: '120px 0px', threshold: 0.01 },
  );
  heroObserver.observe(heroEl);

  const onVisibilityChange = () => syncHeroAmbientPlayback();
  const onScrollLock = (event: Event) => {
    const custom = event as CustomEvent<{ locked?: boolean }>;
    isModalLocked = Boolean(custom.detail?.locked);
    syncHeroAmbientPlayback();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('gp:scroll-lock', onScrollLock);

  rafId = window.requestAnimationFrame(runTimeline);

  const floatTargets = [planeFloatEl, spoonFloatEl, ticketFloatEl].filter(
    (el): el is HTMLElement => el !== null,
  );

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    if (e.matches) {
      window.cancelAnimationFrame(rafId);
      heroEl.classList.remove('is-floating');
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
    heroObserver.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('gp:scroll-lock', onScrollLock);
    heroEl.classList.remove('is-floating', 'is-offscreen');
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    ctx?.revert();
  };
}
