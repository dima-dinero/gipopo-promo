import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  MOTION_DUR,
  MOTION_EASE,
  MOTION_STAGGER,
  prefersReducedMotion,
} from './motionTokens';

gsap.registerPlugin(ScrollTrigger);

interface TabChangeDetail {
  tabId: string;
}

interface WinnersFilterDetail {
  tier: string;
  query: string;
  visibleCount: number;
  source: 'tier' | 'search' | 'clear';
}

interface FaqToggleDetail {
  open: boolean;
  item: HTMLElement | null;
  panel: HTMLElement | null;
}

/**
 * Zero-FOUC downward-only repeatable scroll choreography & interactive tab/filter/FAQ polish
 * for Block 7 («Стойка информации», `#info-desk`).
 *
 * Contract:
 * - Reveals play ONLY on downward scroll (`onEnter`) in a comfortable visible zone.
 * - Never replay when scrolling UP; already-passed elements stay cleanly visible.
 * - Silently reset ONLY when scrolled completely below the viewport (`onLeaveBack` at `top bottom`).
 * - Hidden FAQ panel avoids static `data-reveal` traps and animates cleanly on tab activation.
 * - Refreshes downstream `ScrollTrigger` (SiteFooter dome) after every tab/filter/FAQ height change.
 */
export function initInfoDeskReveal(): () => void {
  const sectionEl = document.querySelector<HTMLElement>('#info-desk');
  if (!sectionEl) return () => {};

  const headerTrigger =
    sectionEl.querySelector<HTMLElement>('.gp-info__header') ?? sectionEl;
  const headerItems = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-info-header]'),
  );
  const winnersPanel = sectionEl.querySelector<HTMLElement>('[data-info-panel="winners"]');
  const faqPanel = sectionEl.querySelector<HTMLElement>('[data-info-panel="faq"]');
  const toolbarItems = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-info-toolbar]'),
  );
  const toolbarTrigger = toolbarItems[0] ?? winnersPanel;
  const listEl = sectionEl.querySelector<HTMLElement>('.gp-info__list');
  const rowItems = Array.from(
    sectionEl.querySelectorAll<HTMLElement>('[data-info-row]'),
  );

  const allReveals: HTMLElement[] = [
    ...headerItems,
    ...toolbarItems,
    ...rowItems,
  ];

  const getVisibleRows = (): HTMLElement[] =>
    rowItems.filter((row) => !row.hidden && !row.classList.contains('is-hidden'));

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

  const isWinnersPanelVisible = (): boolean =>
    Boolean(winnersPanel && !winnersPanel.hidden);

  if (prefersReducedMotion()) {
    revealStatic(allReveals);
    const onReducedLayoutChange = () => {
      revealStatic(allReveals);
      scheduleRefresh();
    };
    sectionEl.addEventListener('gp:info-tab-change', onReducedLayoutChange);
    sectionEl.addEventListener('gp:info-winners-filtered', onReducedLayoutChange);
    sectionEl.addEventListener('gp:info-faq-toggle', onReducedLayoutChange);
    return () => {
      if (refreshRaf) cancelAnimationFrame(refreshRaf);
      sectionEl.removeEventListener('gp:info-tab-change', onReducedLayoutChange);
      sectionEl.removeEventListener('gp:info-winners-filtered', onReducedLayoutChange);
      sectionEl.removeEventListener('gp:info-faq-toggle', onReducedLayoutChange);
    };
  }

  let ctx: gsap.Context | null = null;
  let toolbarRevealed = false;
  let rowsRevealed = false;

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

  const onTabChange = (event: Event) => {
    const detail = (event as CustomEvent<TabChangeDetail>).detail;
    if (!detail) return;

    if (detail.tabId === 'faq' && faqPanel) {
      const faqTargets: HTMLElement[] = [
        ...Array.from(faqPanel.querySelectorAll<HTMLElement>('[data-faq-item]')),
        ...Array.from(faqPanel.querySelectorAll<HTMLElement>('.gp-info__hotline')),
      ];

      if (faqTargets.length > 0) {
        gsap.killTweensOf(faqTargets);
        if (prefersReducedMotion()) {
          gsap.set(faqTargets, { clearProps: 'transform,opacity,visibility' });
        } else {
          gsap.fromTo(
            faqTargets,
            { autoAlpha: 0, y: 10 },
            {
              autoAlpha: 1,
              y: 0,
              duration: MOTION_DUR.base,
              stagger: 0.04,
              ease: MOTION_EASE.enter,
              overwrite: 'auto',
              clearProps: 'transform,opacity,visibility',
            },
          );
        }
      }
    } else if (detail.tabId === 'winners') {
      toolbarRevealed = true;
      rowsRevealed = true;

      const visibleRows = getVisibleRows();
      if (prefersReducedMotion()) {
        revealStatic([...toolbarItems, ...visibleRows]);
      } else {
        if (toolbarItems.length > 0) {
          gsap.killTweensOf(toolbarItems);
          gsap.fromTo(
            toolbarItems,
            { autoAlpha: 0, y: 8 },
            {
              autoAlpha: 1,
              y: 0,
              duration: MOTION_DUR.base,
              stagger: 0.04,
              ease: MOTION_EASE.enter,
              overwrite: 'auto',
              onComplete: () => {
                toolbarItems.forEach((el) => el.classList.add('is-revealed'));
              },
            },
          );
        }
        if (visibleRows.length > 0) {
          gsap.killTweensOf(rowItems);
          gsap.fromTo(
            visibleRows,
            { autoAlpha: 0, y: 10 },
            {
              autoAlpha: 1,
              y: 0,
              duration: MOTION_DUR.base,
              stagger: 0.032,
              ease: MOTION_EASE.enter,
              overwrite: 'auto',
              onComplete: () => {
                visibleRows.forEach((el) => el.classList.add('is-revealed'));
              },
            },
          );
        }
      }
    }

    scheduleRefresh();
  };

  const onWinnersFiltered = (event: Event) => {
    const detail = (event as CustomEvent<WinnersFilterDetail>).detail;
    rowsRevealed = true;
    const visibleRows = getVisibleRows();

    if (visibleRows.length > 0) {
      if (prefersReducedMotion()) {
        revealStatic(visibleRows);
      } else if (detail?.source === 'tier') {
        gsap.killTweensOf(rowItems);
        visibleRows.forEach((row) => row.classList.remove('is-revealed'));
        gsap.fromTo(
          visibleRows,
          { autoAlpha: 0, y: 8 },
          {
            autoAlpha: 1,
            y: 0,
            duration: MOTION_DUR.base,
            stagger: 0.03,
            ease: MOTION_EASE.enter,
            overwrite: 'auto',
            onComplete: () => {
              visibleRows.forEach((row) => row.classList.add('is-revealed'));
            },
          },
        );
      } else {
        // Live search / clear: keep already-visible rows steady, gently reveal newly shown ones
        const newlyVisible: HTMLElement[] = [];
        visibleRows.forEach((row) => {
          const opacity = Number(gsap.getProperty(row, 'opacity'));
          if (!row.classList.contains('is-revealed') || opacity < 0.99) {
            newlyVisible.push(row);
          } else {
            gsap.set(row, { autoAlpha: 1, y: 0 });
          }
        });

        if (newlyVisible.length > 0) {
          gsap.fromTo(
            newlyVisible,
            { autoAlpha: 0, y: 6 },
            {
              autoAlpha: 1,
              y: 0,
              duration: MOTION_DUR.fast,
              stagger: 0.02,
              ease: MOTION_EASE.enter,
              overwrite: 'auto',
              onComplete: () => {
                newlyVisible.forEach((row) => row.classList.add('is-revealed'));
              },
            },
          );
        }
      }
    }

    scheduleRefresh();
  };

  const onFaqToggle = (event: Event) => {
    const detail = (event as CustomEvent<FaqToggleDetail>).detail;
    if (detail?.open && detail.panel && !prefersReducedMotion()) {
      gsap.killTweensOf(detail.panel);
      gsap.fromTo(
        detail.panel,
        { autoAlpha: 0, y: -6 },
        {
          autoAlpha: 1,
          y: 0,
          duration: MOTION_DUR.base,
          ease: MOTION_EASE.enter,
          overwrite: 'auto',
          clearProps: 'transform,opacity,visibility',
        },
      );
    }

    scheduleRefresh();
  };

  sectionEl.addEventListener('gp:info-tab-change', onTabChange);
  sectionEl.addEventListener('gp:info-winners-filtered', onWinnersFiltered);
  sectionEl.addEventListener('gp:info-faq-toggle', onFaqToggle);

  ctx = gsap.context(() => {
    // 1. Header + tabs cascade (`top 80%`)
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

    // 2. Winners toolbar + column header row (`top 78%`)
    if (toolbarTrigger && toolbarItems.length > 0) {
      const enterToolbar = () => {
        if (toolbarRevealed || !isWinnersPanelVisible()) return;
        toolbarRevealed = true;
        playGroup(toolbarItems, MOTION_STAGGER.tight);
      };
      const resetToolbar = () => {
        if (!toolbarRevealed || !isWinnersPanelVisible()) return;
        toolbarRevealed = false;
        resetGroup(toolbarItems, 14);
      };

      ScrollTrigger.create({ trigger: toolbarTrigger, start: 'top 78%', onEnter: enterToolbar });
      ScrollTrigger.create({ trigger: toolbarTrigger, start: 'top bottom', onLeaveBack: resetToolbar });

      if (isWinnersPanelVisible()) {
        if (isAlreadyScrolledPast(toolbarTrigger)) {
          toolbarRevealed = true;
          revealStatic(toolbarItems);
        } else if (isTriggerInDownwardView(toolbarTrigger, 0.78)) {
          enterToolbar();
        }
      }
    }

    // 3. Winners arrival rows (`top 76%`, crisp 0.042s stagger)
    const rowsTrigger = listEl ?? winnersPanel;
    if (rowsTrigger && rowItems.length > 0) {
      const enterRows = () => {
        if (rowsRevealed || !isWinnersPanelVisible()) return;
        rowsRevealed = true;
        playGroup(getVisibleRows(), 0.042);
      };
      const resetRows = () => {
        if (!rowsRevealed || !isWinnersPanelVisible()) return;
        rowsRevealed = false;
        resetGroup(rowItems, 14);
      };

      ScrollTrigger.create({ trigger: rowsTrigger, start: 'top 76%', onEnter: enterRows });
      ScrollTrigger.create({ trigger: rowsTrigger, start: 'top bottom', onLeaveBack: resetRows });

      if (isWinnersPanelVisible()) {
        if (isAlreadyScrolledPast(rowsTrigger)) {
          rowsRevealed = true;
          revealStatic(rowItems);
        } else if (isTriggerInDownwardView(rowsTrigger, 0.76)) {
          enterRows();
        }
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
    sectionEl.removeEventListener('gp:info-tab-change', onTabChange);
    sectionEl.removeEventListener('gp:info-winners-filtered', onWinnersFiltered);
    sectionEl.removeEventListener('gp:info-faq-toggle', onFaqToggle);
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    ctx?.revert();
    ctx = null;
  };
}
