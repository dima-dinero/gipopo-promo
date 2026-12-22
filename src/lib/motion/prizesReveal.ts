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
const SIDE_PILLAR_DELAY = 0.11;
const TICKET_REVEAL_DELAY = 0.22;
const PHOTO_ZOOM_INITIAL_SCALE = 1.13;

interface ResetSpec {
  y: number;
  scale: number;
}

/**
 * Zero-FOUC downward-only repeatable scroll-choreographed reveal, window-like arch photo zoom-out,
 * and weightless 3D Sochi ticket levitation for Block 4 (Prizes, `#prizes`).
 * Plays smoothly on downward scroll (`onEnter`), stays visible when scrolling back UP,
 * and silently resets only once completely below the viewport (`onLeaveBack` at `top bottom`).
 */
export function initPrizesReveal(): () => void {
  const prizesEl = document.querySelector<HTMLElement>('#prizes');
  if (!prizesEl) return () => {};

  const headerTrigger = prizesEl.querySelector<HTMLElement>('.gp-section-header') ?? prizesEl;
  const headerItems = Array.from(
    prizesEl.querySelectorAll<HTMLElement>('[data-prizes-header]'),
  );
  const podiumEl = prizesEl.querySelector<HTMLElement>('.gp-prizes__podium');
  const heroPillar = prizesEl.querySelector<HTMLElement>('[data-prizes-pillar="super"]');
  const weeklyPillar = prizesEl.querySelector<HTMLElement>('[data-prizes-pillar="weekly"]');
  const massPillar = prizesEl.querySelector<HTMLElement>('[data-prizes-pillar="mass"]');
  const sidePillars = [weeklyPillar, massPillar].filter(
    (el): el is HTMLElement => el !== null,
  );

  const haloEl = prizesEl.querySelector<HTMLElement>('[data-prizes-halo]');
  const heroZoomEl = prizesEl.querySelector<HTMLElement>('[data-prizes-photo-zoom="super"]');
  const weeklyZoomEl = prizesEl.querySelector<HTMLElement>('[data-prizes-photo-zoom="weekly"]');
  const massZoomEl = prizesEl.querySelector<HTMLElement>('[data-prizes-photo-zoom="mass"]');
  const sideZoomEls = [weeklyZoomEl, massZoomEl].filter(
    (el): el is HTMLElement => el !== null,
  );
  const allZoomEls = [heroZoomEl, weeklyZoomEl, massZoomEl].filter(
    (el): el is HTMLElement => el !== null,
  );

  const ticketRevealEl = prizesEl.querySelector<HTMLElement>('[data-prizes-ticket-reveal]');
  const ticketFloatEl = prizesEl.querySelector<HTMLElement>('[data-prizes-ticket-float]');
  const ctaWrapEl = prizesEl.querySelector<HTMLElement>('[data-prizes-cta]');

  const allReveals: HTMLElement[] = [
    ...headerItems,
    ...(heroPillar ? [heroPillar] : []),
    ...sidePillars,
    ...(haloEl ? [haloEl] : []),
    ...(ticketRevealEl ? [ticketRevealEl] : []),
    ...(ctaWrapEl ? [ctaWrapEl] : []),
  ];

  const revealEverythingStatic = () => {
    allReveals.forEach((el) => {
      gsap.set(el, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotation: 0 });
      el.classList.add('is-revealed');
    });
    allZoomEls.forEach((el) => {
      gsap.set(el, { scale: 1 });
      el.classList.add('is-revealed');
    });
    if (ticketFloatEl) {
      gsap.set(ticketFloatEl, { y: 0, rotation: 0 });
    }
  };

  if (prefersReducedMotion()) {
    revealEverythingStatic();
    return () => {};
  }

  let ctx: gsap.Context | null = null;
  let ticketFloatTween: gsap.core.Tween | null = null;
  let isTicketRevealed = false;
  let isSectionInView = false;

  const isAlreadyScrolledPast = (el: HTMLElement): boolean => el.getBoundingClientRect().bottom <= 0;

  const isTriggerInDownwardView = (el: HTMLElement, topRatio = 0.72): boolean => {
    const rect = el.getBoundingClientRect();
    return rect.top < window.innerHeight * topRatio && rect.bottom > 0;
  };

  const pauseTicketFloat = (resetToZero = false) => {
    if (!ticketFloatTween) return;
    if (resetToZero) {
      ticketFloatTween.pause(0);
    } else {
      ticketFloatTween.pause();
    }
  };

  const resumeTicketFloatIfReady = () => {
    if (!ticketFloatTween || !isTicketRevealed || !isSectionInView || prefersReducedMotion()) {
      return;
    }
    ticketFloatTween.play();
  };

  const resetSimpleGroup = (els: HTMLElement[], spec: ResetSpec) => {
    gsap.killTweensOf(els);
    els.forEach((el) => el.classList.remove('is-revealed'));
    gsap.set(els, {
      autoAlpha: 0,
      y: spec.y,
      scale: spec.scale,
    });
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
      },
    });
  };

  const bindRepeatableSimpleGroup = (
    els: HTMLElement[],
    triggerEl: HTMLElement,
    start: string,
    stagger: number,
    resetSpec: ResetSpec,
    initialTopRatio = 0.72,
  ) => {
    if (els.length === 0) return;

    let isRevealed = false;

    const triggerEnter = () => {
      if (isRevealed) return;
      isRevealed = true;
      playSimpleGroup(els, stagger);
    };

    const triggerReset = () => {
      if (!isRevealed) return;
      isRevealed = false;
      resetSimpleGroup(els, resetSpec);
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

    if (isAlreadyScrolledPast(triggerEl)) {
      isRevealed = true;
      els.forEach((el) => {
        gsap.set(el, { autoAlpha: 1, y: 0, scale: 1 });
        el.classList.add('is-revealed');
      });
    } else if (isTriggerInDownwardView(triggerEl, initialTopRatio)) {
      triggerEnter();
    }
  };

  const resetHeroElements = () => {
    isTicketRevealed = false;
    pauseTicketFloat(true);

    if (heroPillar) {
      gsap.killTweensOf(heroPillar);
      heroPillar.classList.remove('is-revealed');
      gsap.set(heroPillar, { autoAlpha: 0, y: 22, scale: 0.96 });
    }
    if (haloEl) {
      gsap.killTweensOf(haloEl);
      haloEl.classList.remove('is-revealed');
      gsap.set(haloEl, { autoAlpha: 0, scale: 0.9 });
    }
    if (heroZoomEl) {
      gsap.killTweensOf(heroZoomEl);
      heroZoomEl.classList.remove('is-revealed');
      gsap.set(heroZoomEl, { scale: PHOTO_ZOOM_INITIAL_SCALE });
    }
    if (ticketRevealEl) {
      gsap.killTweensOf(ticketRevealEl);
      ticketRevealEl.classList.remove('is-revealed');
      gsap.set(ticketRevealEl, {
        autoAlpha: 0,
        x: 18,
        y: 10,
        rotation: 3,
        scale: 0.96,
      });
    }
  };

  const resetSidePillar = (pillar: HTMLElement | null, zoomEl: HTMLElement | null) => {
    if (pillar) {
      gsap.killTweensOf(pillar);
      pillar.classList.remove('is-revealed');
      gsap.set(pillar, { autoAlpha: 0, y: 22, scale: 0.96 });
    }
    if (zoomEl) {
      gsap.killTweensOf(zoomEl);
      zoomEl.classList.remove('is-revealed');
      gsap.set(zoomEl, { scale: PHOTO_ZOOM_INITIAL_SCALE });
    }
  };

  const addHeroToTimeline = (tl: gsap.core.Timeline) => {
    if (heroPillar) {
      tl.to(
        heroPillar,
        {
          autoAlpha: 1,
          y: 0,
          scale: 1,
          duration: MOTION_DUR.enter,
          ease: MOTION_EASE.enter,
          onComplete: () => heroPillar.classList.add('is-revealed'),
        },
        0,
      );
    }

    if (haloEl) {
      tl.fromTo(
        haloEl,
        { autoAlpha: 0, scale: 0.9 },
        {
          autoAlpha: 1,
          scale: 1,
          duration: MOTION_DUR.hero,
          ease: MOTION_EASE.enter,
          onComplete: () => haloEl.classList.add('is-revealed'),
        },
        0,
      );
    }

    if (heroZoomEl) {
      tl.fromTo(
        heroZoomEl,
        { scale: PHOTO_ZOOM_INITIAL_SCALE },
        {
          scale: 1,
          duration: MOTION_DUR.hero,
          ease: MOTION_EASE.enter,
          onComplete: () => heroZoomEl.classList.add('is-revealed'),
        },
        0,
      );
    }

    if (ticketRevealEl) {
      tl.to(
        ticketRevealEl,
        {
          autoAlpha: 1,
          x: 0,
          y: 0,
          rotation: 0,
          scale: 1,
          duration: MOTION_DUR.enter,
          ease: MOTION_EASE.enter,
          onComplete: () => {
            ticketRevealEl.classList.add('is-revealed');
            isTicketRevealed = true;
            resumeTicketFloatIfReady();
          },
        },
        TICKET_REVEAL_DELAY,
      );
    }
  };

  ctx = gsap.context(() => {
    // Prepare initial hidden states aligned with Zero-FOUC CSS
    if (haloEl) {
      gsap.set(haloEl, { autoAlpha: 0, scale: 0.9 });
    }
    if (allZoomEls.length > 0) {
      gsap.set(allZoomEls, { scale: PHOTO_ZOOM_INITIAL_SCALE });
    }

    // Isolated inner ambient levitation tween for the 3D Sochi ticket (paused while off-screen)
    if (ticketFloatEl) {
      ticketFloatTween = gsap.to(ticketFloatEl, {
        y: -7,
        rotation: -1.4,
        duration: 3.4,
        ease: MOTION_EASE.drift,
        yoyo: true,
        repeat: -1,
        paused: true,
      });
    }

    // Track whether the Prizes section is currently visible in the viewport for ticket levitation
    const sectionRect = prizesEl.getBoundingClientRect();
    isSectionInView = sectionRect.top < window.innerHeight && sectionRect.bottom > 0;

    ScrollTrigger.create({
      trigger: prizesEl,
      start: 'top bottom',
      end: 'bottom top',
      onEnter: () => {
        isSectionInView = true;
        resumeTicketFloatIfReady();
      },
      onEnterBack: () => {
        isSectionInView = true;
        resumeTicketFloatIfReady();
      },
      onLeave: () => {
        isSectionInView = false;
        pauseTicketFloat(false);
      },
      onLeaveBack: () => {
        isSectionInView = false;
        pauseTicketFloat(false);
      },
    });

    // 1. Section header cascade (downward-only repeatable)
    bindRepeatableSimpleGroup(
      headerItems,
      headerTrigger,
      'top 81%',
      MOTION_STAGGER.base,
      { y: 14, scale: 1 },
      0.81,
    );

    // 2. Podium: Desktop center-outward choreography vs Mobile per-pillar choreography
    if (window.innerWidth >= DESKTOP_MIN_WIDTH && podiumEl) {
      let podiumTl: gsap.core.Timeline | null = null;
      let isPodiumRevealed = false;

      const playPodium = () => {
        if (isPodiumRevealed) return;
        isPodiumRevealed = true;
        podiumTl?.kill();

        const tl = gsap.timeline();
        podiumTl = tl;

        // Center Superprize pillar + golden halo + arch zoom-out + 3D ticket
        addHeroToTimeline(tl);

        // Left & right pillars rise synchronously at +0.09s with arch window zoom-out
        if (sidePillars.length > 0) {
          tl.to(
            sidePillars,
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: MOTION_DUR.enter,
              ease: MOTION_EASE.enter,
              onComplete: () => {
                sidePillars.forEach((el) => el.classList.add('is-revealed'));
              },
            },
            SIDE_PILLAR_DELAY,
          );
        }

        if (sideZoomEls.length > 0) {
          tl.fromTo(
            sideZoomEls,
            { scale: PHOTO_ZOOM_INITIAL_SCALE },
            {
              scale: 1,
              duration: MOTION_DUR.hero,
              ease: MOTION_EASE.enter,
              onComplete: () => {
                sideZoomEls.forEach((el) => el.classList.add('is-revealed'));
              },
            },
            SIDE_PILLAR_DELAY,
          );
        }
      };

      const resetPodium = () => {
        isPodiumRevealed = false;
        podiumTl?.kill();
        podiumTl = null;
        resetHeroElements();
        resetSidePillar(weeklyPillar, weeklyZoomEl);
        resetSidePillar(massPillar, massZoomEl);
      };

      const revealPodiumStatic = () => {
        isPodiumRevealed = true;
        isTicketRevealed = true;
        [heroPillar, ...sidePillars, haloEl, ticketRevealEl].forEach((el) => {
          if (!el) return;
          gsap.set(el, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotation: 0 });
          el.classList.add('is-revealed');
        });
        allZoomEls.forEach((el) => {
          gsap.set(el, { scale: 1 });
          el.classList.add('is-revealed');
        });
        resumeTicketFloatIfReady();
      };

      ScrollTrigger.create({
        trigger: podiumEl,
        start: 'top 74%',
        onEnter: playPodium,
      });

      ScrollTrigger.create({
        trigger: podiumEl,
        start: 'top bottom',
        onLeaveBack: resetPodium,
      });

      if (isAlreadyScrolledPast(podiumEl)) {
        revealPodiumStatic();
      } else if (isTriggerInDownwardView(podiumEl, 0.74)) {
        playPodium();
      }
    } else {
      // Mobile / Tablet stacked column: each pillar reveals cleanly as it enters view
      const heroShell =
        prizesEl.querySelector<HTMLElement>('[data-prizes-pillar-shell="super"]') ?? heroPillar;
      if (heroShell) {
        let heroTl: gsap.core.Timeline | null = null;
        let isHeroRevealed = false;

        const playHero = () => {
          if (isHeroRevealed) return;
          isHeroRevealed = true;
          heroTl?.kill();
          const tl = gsap.timeline();
          heroTl = tl;
          addHeroToTimeline(tl);
        };

        const resetHero = () => {
          isHeroRevealed = false;
          heroTl?.kill();
          heroTl = null;
          resetHeroElements();
        };

        ScrollTrigger.create({
          trigger: heroShell,
          start: 'top 80%',
          onEnter: playHero,
        });

        ScrollTrigger.create({
          trigger: heroShell,
          start: 'top bottom',
          onLeaveBack: resetHero,
        });

        if (isAlreadyScrolledPast(heroShell)) {
          isHeroRevealed = true;
          isTicketRevealed = true;
          [heroPillar, haloEl, ticketRevealEl].forEach((el) => {
            if (!el) return;
            gsap.set(el, { autoAlpha: 1, x: 0, y: 0, scale: 1, rotation: 0 });
            el.classList.add('is-revealed');
          });
          if (heroZoomEl) {
            gsap.set(heroZoomEl, { scale: 1 });
            heroZoomEl.classList.add('is-revealed');
          }
          resumeTicketFloatIfReady();
        } else if (isTriggerInDownwardView(heroShell, 0.8)) {
          playHero();
        }
      }

      const sideEntries: Array<{
        id: 'weekly' | 'mass';
        pillar: HTMLElement | null;
        zoom: HTMLElement | null;
      }> = [
        { id: 'weekly', pillar: weeklyPillar, zoom: weeklyZoomEl },
        { id: 'mass', pillar: massPillar, zoom: massZoomEl },
      ];

      sideEntries.forEach(({ id, pillar, zoom }) => {
        const shell =
          prizesEl.querySelector<HTMLElement>(`[data-prizes-pillar-shell="${id}"]`) ?? pillar;
        if (!shell || !pillar) return;

        let pillarTl: gsap.core.Timeline | null = null;
        let isRevealed = false;

        const playSide = () => {
          if (isRevealed) return;
          isRevealed = true;
          pillarTl?.kill();

          const tl = gsap.timeline();
          pillarTl = tl;

          tl.to(
            pillar,
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: MOTION_DUR.enter,
              ease: MOTION_EASE.enter,
              onComplete: () => pillar.classList.add('is-revealed'),
            },
            0,
          );

          if (zoom) {
            tl.fromTo(
              zoom,
              { scale: PHOTO_ZOOM_INITIAL_SCALE },
              {
                scale: 1,
                duration: MOTION_DUR.hero,
                ease: MOTION_EASE.enter,
                onComplete: () => zoom.classList.add('is-revealed'),
              },
              0,
            );
          }
        };

        const resetSide = () => {
          isRevealed = false;
          pillarTl?.kill();
          pillarTl = null;
          resetSidePillar(pillar, zoom);
        };

        ScrollTrigger.create({
          trigger: shell,
          start: 'top 80%',
          onEnter: playSide,
        });

        ScrollTrigger.create({
          trigger: shell,
          start: 'top bottom',
          onLeaveBack: resetSide,
        });

        if (isAlreadyScrolledPast(shell)) {
          isRevealed = true;
          gsap.set(pillar, { autoAlpha: 1, y: 0, scale: 1 });
          pillar.classList.add('is-revealed');
          if (zoom) {
            gsap.set(zoom, { scale: 1 });
            zoom.classList.add('is-revealed');
          }
        } else if (isTriggerInDownwardView(shell, 0.8)) {
          playSide();
        }
      });
    }

    // 3. Bottom CTA smoothly closes out the section
    if (ctaWrapEl) {
      bindRepeatableSimpleGroup(
        [ctaWrapEl],
        ctaWrapEl,
        'top 87%',
        0,
        { y: 14, scale: 1 },
        0.87,
      );
    }
  }, prizesEl);

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onReducedMotionChange = (event: MediaQueryListEvent) => {
    if (event.matches) {
      ticketFloatTween?.kill();
      ticketFloatTween = null;
      ctx?.revert();
      ctx = null;
      revealEverythingStatic();
    }
  };
  reducedMotionQuery.addEventListener('change', onReducedMotionChange);

  return () => {
    ticketFloatTween?.kill();
    ticketFloatTween = null;
    reducedMotionQuery.removeEventListener('change', onReducedMotionChange);
    ctx?.revert();
    ctx = null;
  };
}
