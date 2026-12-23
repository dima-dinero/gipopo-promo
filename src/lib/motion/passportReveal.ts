import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

interface ResetSpec {
  y: number;
  scale: number;
}

/**
 * Zero-FOUC downward-only repeatable scroll choreography & gentle product-arc levitation
 * for Block 5 («ГипоПаспорт», `#passport`).
 *
 * Strictly follows the project Motion System contract:
 * - Plays smoothly on downward scroll (`onEnter`) in a comfortable visible zone.
 * - Never replays when scrolling back UP (stays cleanly visible).
 * - Silently resets ONLY when scrolled completely below the viewport (`onLeaveBack` at `top bottom`).
 * - Isolates all transform layers (arc curvature -> reveal -> ambient float -> hover).
 */
export function initPassportReveal(): () => void {
  const passportEl = document.querySelector<HTMLElement>('#passport');
  if (!passportEl) return () => {};

  const headerTrigger =
    passportEl.querySelector<HTMLElement>('.gp-section-header') ?? passportEl;
  const headerItems = Array.from(
    passportEl.querySelectorAll<HTMLElement>('[data-passport-header]'),
  );
  const arcEl = passportEl.querySelector<HTMLElement>('.gp-passport__sky-arc');
  const arcItems = Array.from(
    passportEl.querySelectorAll<HTMLElement>('[data-passport-arc-item]'),
  );
  const floatWraps = Array.from(
    passportEl.querySelectorAll<HTMLElement>('[data-passport-float]'),
  );
  const bookRevealEl = passportEl.querySelector<HTMLElement>('[data-passport-book]');
  const visaSlotEls = Array.from(
    passportEl.querySelectorAll<HTMLElement>('[data-passport-slot]'),
  );

  // Center-out stagger order for the 5-product sky arc: 3 -> (2, 4) -> (1, 5)
  const centerItem = arcItems[2] ?? null;
  const innerPair = [arcItems[1], arcItems[3]].filter(
    (el): el is HTMLElement => Boolean(el),
  );
  const outerPair = [arcItems[0], arcItems[4]].filter(
    (el): el is HTMLElement => Boolean(el),
  );

  const allReveals: HTMLElement[] = [
    ...headerItems,
    ...arcItems,
    ...(bookRevealEl ? [bookRevealEl] : []),
    ...visaSlotEls,
  ];

  const revealEverythingStatic = () => {
    allReveals.forEach((el) => {
      gsap.set(el, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotation: 0 });
      el.classList.add('is-revealed');
    });
    floatWraps.forEach((el) => gsap.set(el, { y: 0, rotation: 0 }));
  };

  if (prefersReducedMotion()) {
    revealEverythingStatic();
    return () => {};
  }

  let ctx: gsap.Context | null = null;
  let floatsInitialized = false;
  let isSectionInView = false;

  const isAlreadyScrolledPast = (el: HTMLElement): boolean =>
    el.getBoundingClientRect().bottom <= 0;

  const isTriggerInDownwardView = (el: HTMLElement, topRatio = 0.78): boolean => {
    const rect = el.getBoundingClientRect();
    return rect.top < window.innerHeight * topRatio && rect.bottom > 0;
  };

  const startOrResumeArcFloats = () => {
    if (prefersReducedMotion() || !isSectionInView) return;
    if (!floatsInitialized) {
      floatsInitialized = true;
      passportEl.classList.add('is-arc-floating');
    }
    passportEl.classList.add('is-in-view');
  };

  const pauseArcFloats = () => {
    passportEl.classList.remove('is-in-view');
  };

  const resetSimpleGroup = (els: HTMLElement[], spec: ResetSpec) => {
    gsap.killTweensOf(els);
    els.forEach((el) => el.classList.remove('is-revealed'));
    gsap.set(els, { autoAlpha: 0, y: spec.y, scale: spec.scale });
  };

  const playSimpleGroup = (els: HTMLElement[], stagger: number) => {
    gsap.killTweensOf(els);
    gsap.to(els, {
      autoAlpha: 1,
      y: 0,
      scale: 1,
      duration: MOTION_DUR.enter,
      stagger,
      ease: MOTION_EASE.enter,
      overwrite: 'auto',
      onComplete: () => {
        els.forEach((el) => el.classList.add('is-revealed'));
        gsap.set(els, { clearProps: 'transform' });
      },
    });
  };

  ctx = gsap.context(() => {
    // Track section viewport presence to pause ambient float tweens cleanly off-screen
    const rect0 = passportEl.getBoundingClientRect();
    isSectionInView = rect0.top < window.innerHeight && rect0.bottom > 0;

    ScrollTrigger.create({
      trigger: passportEl,
      start: 'top bottom',
      end: 'bottom top',
      onEnter: () => {
        isSectionInView = true;
        if (floatsInitialized) startOrResumeArcFloats();
      },
      onEnterBack: () => {
        isSectionInView = true;
        if (floatsInitialized) startOrResumeArcFloats();
      },
      onLeave: () => {
        isSectionInView = false;
        pauseArcFloats();
      },
      onLeaveBack: () => {
        isSectionInView = false;
        pauseArcFloats();
      },
    });

    // 1. Header cascade (`top 80%`)
    if (headerItems.length > 0) {
      let headerRevealed = false;
      const enterHeader = () => {
        if (headerRevealed) return;
        headerRevealed = true;
        playSimpleGroup(headerItems, MOTION_STAGGER.base);
      };
      const resetHeader = () => {
        if (!headerRevealed) return;
        headerRevealed = false;
        resetSimpleGroup(headerItems, { y: 14, scale: 1 });
      };

      ScrollTrigger.create({ trigger: headerTrigger, start: 'top 80%', onEnter: enterHeader });
      ScrollTrigger.create({ trigger: headerTrigger, start: 'top bottom', onLeaveBack: resetHeader });

      if (isAlreadyScrolledPast(headerTrigger)) {
        headerRevealed = true;
        headerItems.forEach((el) => {
          gsap.set(el, { autoAlpha: 1, y: 0, scale: 1 });
          el.classList.add('is-revealed');
        });
      } else if (isTriggerInDownwardView(headerTrigger, 0.8)) {
        enterHeader();
      }
    }

    // 2. Open-Sky 5-Product Arc — center-outward buoyant wave (`3 -> 2,4 -> 1,5`)
    if (arcEl && arcItems.length > 0) {
      let arcTl: gsap.core.Timeline | null = null;
      let arcRevealed = false;

      const playArc = () => {
        if (arcRevealed) return;
        arcRevealed = true;
        arcTl?.kill();

        const tl = gsap.timeline({
          defaults: { ease: MOTION_EASE.enter, duration: MOTION_DUR.enter },
          onComplete: () => {
            arcItems.forEach((el) => el.classList.add('is-revealed'));
            gsap.set(arcItems, { clearProps: 'transform' });
            startOrResumeArcFloats();
          },
        });
        arcTl = tl;

        if (centerItem) {
          tl.to(centerItem, { autoAlpha: 1, y: 0, scale: 1 }, 0);
        }
        if (innerPair.length > 0) {
          tl.to(innerPair, { autoAlpha: 1, y: 0, scale: 1 }, 0.08);
        }
        if (outerPair.length > 0) {
          tl.to(outerPair, { autoAlpha: 1, y: 0, scale: 1 }, 0.16);
        }
      };

      const resetArc = () => {
        if (!arcRevealed) return;
        arcRevealed = false;
        arcTl?.kill();
        arcTl = null;
        pauseArcFloats();
        resetSimpleGroup(arcItems, { y: 14, scale: 1 });
      };

      ScrollTrigger.create({ trigger: arcEl, start: 'top 78%', onEnter: playArc });
      ScrollTrigger.create({ trigger: arcEl, start: 'top bottom', onLeaveBack: resetArc });

      if (isAlreadyScrolledPast(arcEl)) {
        arcRevealed = true;
        arcItems.forEach((el) => {
          gsap.set(el, { autoAlpha: 1, y: 0, scale: 1 });
          el.classList.add('is-revealed');
        });
        startOrResumeArcFloats();
      } else if (isTriggerInDownwardView(arcEl, 0.78)) {
        playArc();
      }
    }

    // 3. Tactile Travel Passport Book + crisp micro-cascade of 5 visa slots (`01 -> 05`)
    if (bookRevealEl) {
      let bookTl: gsap.core.Timeline | null = null;
      let bookRevealed = false;

      const playBook = () => {
        if (bookRevealed) return;
        bookRevealed = true;
        bookTl?.kill();

        const tl = gsap.timeline();
        bookTl = tl;

        tl.to(
          bookRevealEl,
          {
            autoAlpha: 1,
            y: 0,
            duration: MOTION_DUR.enter,
            ease: MOTION_EASE.enter,
            onComplete: () => {
              bookRevealEl.classList.add('is-revealed');
              gsap.set(bookRevealEl, { clearProps: 'transform' });
            },
          },
          0,
        );

        if (visaSlotEls.length > 0) {
          tl.to(
            visaSlotEls,
            {
              autoAlpha: 1,
              duration: MOTION_DUR.base,
              stagger: MOTION_STAGGER.tight,
              ease: MOTION_EASE.enter,
              onComplete: () => {
                visaSlotEls.forEach((el) => el.classList.add('is-revealed'));
              },
            },
            0.16,
          );
        }
      };

      const resetBook = () => {
        if (!bookRevealed) return;
        bookRevealed = false;
        bookTl?.kill();
        bookTl = null;
        bookRevealEl.classList.remove('is-revealed');
        gsap.set(bookRevealEl, { autoAlpha: 0, y: 20 });
        if (visaSlotEls.length > 0) {
          visaSlotEls.forEach((el) => el.classList.remove('is-revealed'));
          gsap.set(visaSlotEls, { autoAlpha: 0 });
        }
      };

      ScrollTrigger.create({ trigger: bookRevealEl, start: 'top 76%', onEnter: playBook });
      ScrollTrigger.create({ trigger: bookRevealEl, start: 'top bottom', onLeaveBack: resetBook });

      if (isAlreadyScrolledPast(bookRevealEl)) {
        bookRevealed = true;
        gsap.set(bookRevealEl, { autoAlpha: 1, y: 0, scale: 1 });
        bookRevealEl.classList.add('is-revealed');
        visaSlotEls.forEach((el) => {
          gsap.set(el, { autoAlpha: 1, scale: 1 });
          el.classList.add('is-revealed');
        });
      } else if (isTriggerInDownwardView(bookRevealEl, 0.76)) {
        playBook();
      }
    }
  }, passportEl);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      floatsInitialized = false;
      passportEl.classList.remove('is-arc-floating', 'is-in-view');
      ctx?.revert();
      ctx = null;
      revealEverythingStatic();
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  return () => {
    passportEl.classList.remove('is-arc-floating', 'is-in-view');
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    ctx?.revert();
    ctx = null;
  };
}
