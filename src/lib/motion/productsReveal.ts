import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

/**
 * Zero-FOUC downward-only repeatable scroll choreography & category filter transitions
 * for Block 6 («Продукты-участники», `#products`).
 *
 * Contract:
 * - Reveals play ONLY on downward scroll (`onEnter`) in a comfortable visible zone.
 * - Never replay when scrolling UP; already-passed elements stay cleanly visible.
 * - Silently reset ONLY when scrolled completely below the viewport (`onLeaveBack` at `top bottom`).
 * - Syncs with `gp:products-filtered` from `initProductsFilter()` to animate newly visible cards
 *   and refresh downstream `ScrollTrigger` positions when section height changes.
 */
export function initProductsReveal(): () => void {
  const sectionEl = document.querySelector<HTMLElement>('#products');
  if (!sectionEl) return () => {};

  const headerTrigger =
    sectionEl.querySelector<HTMLElement>('.gp-products__header') ?? sectionEl;
  const headerItems = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-products-header]'),
  );
  const filtersEl = sectionEl.querySelector<HTMLElement>('[data-products-filters]');
  const shelfEl = sectionEl.querySelector<HTMLElement>('.gp-products__shelf');
  const allCards = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-products-card]'),
  );
  const footerTrigger = sectionEl.querySelector<HTMLElement>('.gp-products__footer');
  const footerItems = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-products-footer]'),
  );

  const allReveals: HTMLElement[] = [
    ...headerItems,
    ...(filtersEl ? [filtersEl] : []),
    ...allCards,
    ...footerItems,
  ];

  const getVisibleCards = (): HTMLElement[] =>
    allCards.filter((card) => !card.hidden && !card.classList.contains('is-hidden'));

  const revealStatic = (els: HTMLElement[]) => {
    gsap.killTweensOf(els);
    els.forEach((el) => {
      gsap.set(el, { autoAlpha: 1, x: 0, y: 0, scale: 1 });
      el.classList.add('is-revealed');
    });
  };

  let refreshRaf = 0;
  const scheduleRefresh = () => {
    if (refreshRaf) cancelAnimationFrame(refreshRaf);
    refreshRaf = requestAnimationFrame(() => {
      refreshRaf = 0;
      ScrollTrigger.refresh();
    });
  };

  const isAlreadyScrolledPast = (el: HTMLElement): boolean =>
    el.getBoundingClientRect().bottom <= 0;

  const isTriggerInDownwardView = (el: HTMLElement, topRatio: number): boolean => {
    const rect = el.getBoundingClientRect();
    return rect.top < window.innerHeight * topRatio && rect.bottom > 0;
  };

  if (prefersReducedMotion()) {
    revealStatic(allReveals);
    const onFilteredReduced = () => {
      revealStatic(getVisibleCards());
      scheduleRefresh();
    };
    sectionEl.addEventListener('gp:products-filtered', onFilteredReduced);
    return () => {
      if (refreshRaf) cancelAnimationFrame(refreshRaf);
      sectionEl.removeEventListener('gp:products-filtered', onFilteredReduced);
    };
  }

  let ctx: gsap.Context | null = null;
  let cardsRevealed = false;

  const resetGroup = (els: HTMLElement[], y = 14) => {
    gsap.killTweensOf(els);
    els.forEach((el) => el.classList.remove('is-revealed'));
    gsap.set(els, { autoAlpha: 0, y, scale: 1 });
  };

  const playGroup = (els: HTMLElement[], stagger: number) => {
    if (els.length === 0) return;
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
      },
    });
  };

  const onProductsFiltered = () => {
    cardsRevealed = true;
    gsap.killTweensOf(allCards);

    const visibleCards = getVisibleCards();
    if (visibleCards.length > 0) {
      if (prefersReducedMotion()) {
        revealStatic(visibleCards);
      } else {
        visibleCards.forEach((card) => card.classList.remove('is-revealed'));
        gsap.fromTo(
          visibleCards,
          { autoAlpha: 0, y: 12, scale: 0.97 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: MOTION_DUR.base,
            stagger: 0.04,
            ease: MOTION_EASE.enter,
            overwrite: 'auto',
            onComplete: () => {
              visibleCards.forEach((card) => card.classList.add('is-revealed'));
            },
          },
        );
      }
    }

    scheduleRefresh();
  };

  sectionEl.addEventListener('gp:products-filtered', onProductsFiltered);

  ctx = gsap.context(() => {
    // 1. Header cascade (`top 80%`)
    if (headerItems.length > 0) {
      let headerRevealed = false;
      const enterHeader = () => {
        if (headerRevealed) return;
        headerRevealed = true;
        playGroup(headerItems, MOTION_STAGGER.base);
      };
      const resetHeader = () => {
        if (!headerRevealed) return;
        headerRevealed = false;
        resetGroup(headerItems, 14);
      };

      ScrollTrigger.create({ trigger: headerTrigger, start: 'top 80%', onEnter: enterHeader });
      ScrollTrigger.create({ trigger: headerTrigger, start: 'top bottom', onLeaveBack: resetHeader });

      if (isAlreadyScrolledPast(headerTrigger)) {
        headerRevealed = true;
        revealStatic(headerItems);
      } else if (isTriggerInDownwardView(headerTrigger, 0.8)) {
        enterHeader();
      }
    }

    // 2. Category filter pill bar (`top 79%`)
    if (filtersEl) {
      let filtersRevealed = false;
      const enterFilters = () => {
        if (filtersRevealed) return;
        filtersRevealed = true;
        playGroup([filtersEl], 0);
      };
      const resetFilters = () => {
        if (!filtersRevealed) return;
        filtersRevealed = false;
        resetGroup([filtersEl], 14);
      };

      ScrollTrigger.create({ trigger: filtersEl, start: 'top 79%', onEnter: enterFilters });
      ScrollTrigger.create({ trigger: filtersEl, start: 'top bottom', onLeaveBack: resetFilters });

      if (isAlreadyScrolledPast(filtersEl)) {
        filtersRevealed = true;
        revealStatic([filtersEl]);
      } else if (isTriggerInDownwardView(filtersEl, 0.79)) {
        enterFilters();
      }
    }

    // 3. Product cards shelf (`top 76%`, crisp 0.055s stagger on currently visible cards)
    if (shelfEl && allCards.length > 0) {
      const enterCards = () => {
        if (cardsRevealed) return;
        cardsRevealed = true;
        const visibleCards = getVisibleCards();
        playGroup(visibleCards, 0.055);
      };
      const resetCards = () => {
        if (!cardsRevealed) return;
        cardsRevealed = false;
        resetGroup(allCards, 14);
      };

      ScrollTrigger.create({ trigger: shelfEl, start: 'top 76%', onEnter: enterCards });
      ScrollTrigger.create({ trigger: shelfEl, start: 'top bottom', onLeaveBack: resetCards });

      if (isAlreadyScrolledPast(shelfEl)) {
        cardsRevealed = true;
        revealStatic(allCards);
      } else if (isTriggerInDownwardView(shelfEl, 0.76)) {
        enterCards();
      }
    }

    // 4. Bottom CTA + WHO legal disclaimer (`top 86%`)
    if (footerTrigger && footerItems.length > 0) {
      let footerRevealed = false;
      const enterFooter = () => {
        if (footerRevealed) return;
        footerRevealed = true;
        playGroup(footerItems, MOTION_STAGGER.base);
      };
      const resetFooter = () => {
        if (!footerRevealed) return;
        footerRevealed = false;
        resetGroup(footerItems, 14);
      };

      ScrollTrigger.create({ trigger: footerTrigger, start: 'top 86%', onEnter: enterFooter });
      ScrollTrigger.create({ trigger: footerTrigger, start: 'top bottom', onLeaveBack: resetFooter });

      if (isAlreadyScrolledPast(footerTrigger)) {
        footerRevealed = true;
        revealStatic(footerItems);
      } else if (isTriggerInDownwardView(footerTrigger, 0.86)) {
        enterFooter();
      }
    }
  }, sectionEl);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      ctx?.revert();
      ctx = null;
      revealStatic(allReveals);
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  return () => {
    if (refreshRaf) cancelAnimationFrame(refreshRaf);
    sectionEl.removeEventListener('gp:products-filtered', onProductsFiltered);
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    ctx?.revert();
    ctx = null;
  };
}
