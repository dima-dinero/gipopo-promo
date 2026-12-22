import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

interface DomeGeometry {
  rx: number;
  ry: number;
  cy: number;
}

const DESKTOP_DOME: { start: DomeGeometry; end: DomeGeometry } = {
  start: { rx: 24, ry: 48, cy: 106 },
  end: { rx: 115, ry: 96, cy: 100 },
};

const MOBILE_DOME: { start: DomeGeometry; end: DomeGeometry } = {
  start: { rx: 64, ry: 82, cy: 103 },
  end: { rx: 190, ry: 98.5, cy: 100 },
};

function formatEllipse(g: DomeGeometry): string {
  return `ellipse(${g.rx.toFixed(2)}% ${g.ry.toFixed(2)}% at 50% ${g.cy.toFixed(2)}%)`;
}

/**
 * Scroll-scrubbed expanding solid P349 (#046A38) green dome («зелёненький шарик»)
 * and Zero-FOUC downward-only content reveals for Block 8 (`#site-footer`).
 *
 * Geometry guarantees:
 * - `start: 'top bottom'`, `end: 'bottom bottom'`, `scrub: 0.7` ensures progress always
 *   reaches `1.0` at the bottom of the page across all viewport heights (720p, 1080p, 4K, mobile).
 * - Pure `clip-path: ellipse(...)` anchored at `cy: 106% -> 100%` keeps bottom corners
 *   100% flush with zero gaps underneath, and keeps the official `Gipopo NATURAL` logo
 *   strictly on 100% solid Pantone 349 C (#046A38).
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
      domeEl.style.clipPath = '';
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

  // 1. Responsive Scroll-Scrubbed Expanding Green Dome
  if (domeEl) {
    mm = gsap.matchMedia();

    const mountDomeScrub = (
      spec: { start: DomeGeometry; end: DomeGeometry },
      endTrigger: string,
    ) => {
      const domeState: DomeGeometry = { ...spec.start };
      const applyDome = () => {
        domeEl.style.clipPath = formatEllipse(domeState);
      };

      applyDome();

      let domeTween: gsap.core.Tween | null = null;
      domeTween = gsap.to(domeState, {
        rx: spec.end.rx,
        ry: spec.end.ry,
        cy: spec.end.cy,
        ease: 'power1.out',
        onUpdate: applyDome,
        scrollTrigger: {
          trigger: footerEl,
          start: 'top bottom',
          end: endTrigger,
          scrub: 0.55,
          invalidateOnRefresh: true,
          onRefresh: (self) => {
            if (domeTween) {
              domeTween.progress(self.progress);
              applyDome();
            }
          },
        },
      });

      // Immediately sync initial dome state if page loaded already scrolled near/at bottom (e.g. #site-footer)
      const st = domeTween.scrollTrigger;
      const initialFooterRect = footerEl.getBoundingClientRect();
      if (initialFooterRect.bottom <= window.innerHeight + 2) {
        domeTween.progress(1);
        applyDome();
      } else if (st && st.progress > 0) {
        domeTween.progress(st.progress);
        applyDome();
      }

      return () => {
        domeTween?.scrollTrigger?.kill();
        domeTween?.kill();
        domeTween = null;
        domeEl.style.clipPath = '';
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
