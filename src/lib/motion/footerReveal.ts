import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

interface DomeTransformSpec {
  startScaleX: number;
  startScaleY: number;
  startYPercent: number;
}

// 100% GPU-composited equivalent of the original ellipse(24% 48% at 50% 106%) -> ellipse(115% 96% at 50% 100%)
// Uses a border-radius: 50% solid P349 surface scaled purely on the compositor thread (zero clip-path repaint!)
const DESKTOP_DOME: DomeTransformSpec = {
  startScaleX: 0.21,
  startScaleY: 0.5,
  startYPercent: 3.1,
};

const MOBILE_DOME: DomeTransformSpec = {
  startScaleX: 0.34,
  startScaleY: 0.83,
  startYPercent: 1.5,
};

/**
 * Scroll-scrubbed expanding solid P349 (#046A38) green dome («зелёненький шарик»)
 * and Zero-FOUC downward-only content reveals for Block 8 (`#site-footer`).
 */
export function initFooterReveal(): () => void {
  const footerEl = document.querySelector<HTMLElement>('#site-footer');
  if (!footerEl) return () => {};

  const domeEl = footerEl.querySelector<HTMLElement>('[data-footer-dome]');
  const colEls = Array.from(
    footerEl.querySelectorAll<HTMLElement>('[data-footer-col]'),
  );
  const legalEl = footerEl.querySelector<HTMLElement>('[data-footer-legal]');

  const allReveals: HTMLElement[] = [
    ...colEls,
    ...(legalEl ? [legalEl] : []),
  ];

  const revealEverythingStatic = () => {
    gsap.killTweensOf(allReveals);
    allReveals.forEach((el) => {
      gsap.set(el, { autoAlpha: 1, x: 0, y: 0, scale: 1 });
      el.classList.add('is-revealed');
    });
    if (domeEl) {
      gsap.set(domeEl, { x: 0, y: 0, xPercent: 0, yPercent: 0, scaleX: 1, scaleY: 1 });
    }
  };

  if (prefersReducedMotion()) {
    revealEverythingStatic();
    return () => {};
  }

  let ctx: gsap.Context | null = null;
  let mm: gsap.MatchMedia | null = null;

  const isAlreadyScrolledPast = (el: HTMLElement): boolean =>
    el.getBoundingClientRect().bottom <= 0;

  const isInFooterRevealView = (el: HTMLElement, topRatio: number): boolean => {
    const rect = el.getBoundingClientRect();
    return (
      (rect.top < window.innerHeight * topRatio && rect.bottom > 0) ||
      rect.bottom <= window.innerHeight + 20
    );
  };

  // 1. Responsive Scroll-Scrubbed Expanding Green Dome (100% GPU transform, zero clip-path!)
  if (domeEl) {
    mm = gsap.matchMedia();

    const mountDomeScrub = (spec: DomeTransformSpec, endTrigger: string) => {
      const domeTween = gsap.fromTo(
        domeEl,
        {
          x: 0,
          y: 0,
          xPercent: 0,
          yPercent: spec.startYPercent,
          scaleX: spec.startScaleX,
          scaleY: spec.startScaleY,
        },
        {
          x: 0,
          y: 0,
          xPercent: 0,
          yPercent: 0,
          scaleX: 1,
          scaleY: 1,
          ease: 'power1.out',
          scrollTrigger: {
            trigger: footerEl,
            start: 'top bottom',
            end: endTrigger,
            scrub: 0.45,
            invalidateOnRefresh: true,
          },
        },
      );

      const initialFooterRect = footerEl.getBoundingClientRect();
      if (initialFooterRect.bottom <= window.innerHeight + 2) {
        domeTween.progress(1);
      }

      return () => {
        domeTween.scrollTrigger?.kill();
        domeTween.kill();
        gsap.set(domeEl, { clearProps: 'transform' });
      };
    };

    mm.add('(min-width: 641px)', () => mountDomeScrub(DESKTOP_DOME, 'bottom bottom'));
    mm.add('(max-width: 640px)', () => mountDomeScrub(MOBILE_DOME, 'top 52%'));
  }

  // 2. Downward-Only Repeatable Footer Content Reveals
  ctx = gsap.context(() => {
    if (colEls.length > 0) {
      let colsRevealed = false;

      const enterCols = () => {
        if (colsRevealed) return;
        colsRevealed = true;
        gsap.killTweensOf(colEls);
        gsap.to(colEls, {
          autoAlpha: 1,
          y: 0,
          duration: MOTION_DUR.enter,
          stagger: MOTION_STAGGER.base,
          ease: MOTION_EASE.enter,
          overwrite: 'auto',
          onComplete: () => {
            colEls.forEach((el) => el.classList.add('is-revealed'));
          },
        });
      };

      const resetCols = () => {
        if (!colsRevealed) return;
        colsRevealed = false;
        gsap.killTweensOf(colEls);
        colEls.forEach((el) => el.classList.remove('is-revealed'));
        gsap.set(colEls, { autoAlpha: 0, y: 14 });
      };

      ScrollTrigger.create({
        trigger: footerEl,
        start: 'top 86%',
        onEnter: enterCols,
      });
      ScrollTrigger.create({
        trigger: footerEl,
        start: 'top bottom',
        onLeaveBack: resetCols,
      });

      if (isAlreadyScrolledPast(footerEl)) {
        colsRevealed = true;
        colEls.forEach((el) => {
          gsap.set(el, { autoAlpha: 1, y: 0 });
          el.classList.add('is-revealed');
        });
      } else if (isInFooterRevealView(footerEl, 0.86)) {
        enterCols();
      }
    }

    if (legalEl) {
      let legalRevealed = false;

      const enterLegal = () => {
        if (legalRevealed) return;
        legalRevealed = true;
        gsap.killTweensOf(legalEl);
        gsap.to(legalEl, {
          autoAlpha: 1,
          duration: MOTION_DUR.enter,
          delay: 0.14,
          ease: MOTION_EASE.enter,
          overwrite: 'auto',
          onComplete: () => {
            legalEl.classList.add('is-revealed');
          },
        });
      };

      const resetLegal = () => {
        if (!legalRevealed) return;
        legalRevealed = false;
        gsap.killTweensOf(legalEl);
        legalEl.classList.remove('is-revealed');
        gsap.set(legalEl, { autoAlpha: 0 });
      };

      ScrollTrigger.create({
        trigger: legalEl,
        start: 'top 94%',
        onEnter: enterLegal,
      });
      ScrollTrigger.create({
        trigger: footerEl,
        start: 'top bottom',
        onLeaveBack: resetLegal,
      });

      if (isAlreadyScrolledPast(legalEl)) {
        legalRevealed = true;
        gsap.set(legalEl, { autoAlpha: 1 });
        legalEl.classList.add('is-revealed');
      } else if (isInFooterRevealView(legalEl, 0.94)) {
        enterLegal();
      }
    }
  }, footerEl);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      mm?.revert();
      mm = null;
      ctx?.revert();
      ctx = null;
      revealEverythingStatic();
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  return () => {
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    mm?.revert();
    mm = null;
    ctx?.revert();
    ctx = null;
  };
}
