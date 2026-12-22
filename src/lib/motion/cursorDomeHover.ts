import { prefersReducedMotion } from './motionTokens';

const DOME_SELECTOR = [
  '.gp-btn-primary',
  '.gp-btn-secondary',
  '.gp-pill-btn',
  '.gp-nav__link',
  '.gp-nav__login',
  '.gp-footer__cta',
  '.gp-info__filter-btn',
  '.gp-steps__legal-trigger',
  '.gp-game__hud-btn',
  '.gp-passport__reset',
  '.check-modal__close',
].join(', ');

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function setDomeOrigin(el: HTMLElement, clientX: number, clientY: number): void {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const pctX = clamp(((clientX - rect.left) / rect.width) * 100, -8, 108);
  const pctY = clamp(((clientY - rect.top) / rect.height) * 100, -15, 115);

  el.style.setProperty('--dome-x', `${pctX.toFixed(1)}%`);
  el.style.setProperty('--dome-y', `${pctY.toFixed(1)}%`);
}

let isInitialized = false;

/**
 * Cursor-aware semicircle/dome hover origin controller.
 * Sets `--dome-x` and `--dome-y` on pointer entry (and exit) so every button's
 * `::before` circular clip-path blooms smoothly from the exact side the cursor enters
 * and retreats smoothly back toward the side the cursor leaves.
 */
export function initCursorDomeHover(): void {
  if (isInitialized || typeof document === 'undefined') return;
  isInitialized = true;

  const handleBoundary = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || prefersReducedMotion()) return;

    const target = event.target;
    if (!(target instanceof Element)) return;

    const el = target.closest<HTMLElement>(DOME_SELECTOR);
    if (!el) return;

    // Ignore internal transitions between child nodes inside the same button
    if (event.relatedTarget instanceof Node && el.contains(event.relatedTarget)) {
      return;
    }

    setDomeOrigin(el, event.clientX, event.clientY);
  };

  document.addEventListener('pointerover', handleBoundary, { passive: true });
  document.addEventListener('pointerout', handleBoundary, { passive: true });
}
