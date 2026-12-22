// Generalized Pointer-Events Drag & Drop + Click Engine for Block 5 («ГипоПаспорт»)
// Supports all 4 variants (V1 Паспорт, V2 Чемодан, V3 На борт, V4 Сетка).
// Zero idle animation loops; crisp state transitions on user interaction only.

export interface DragBuilderProduct {
  id: 'meals' | 'pouch' | 'porridge' | 'jar' | 'pasta';
  title: string;
  shortTitle: string;
  stampCode: string;
  image: string;
  imageAlt: string;
  isSquareTray?: boolean;
}

export interface DragBuilderTier {
  min: number;
  badge: string;
  shortLabel: string;
  title: string;
  desc: string;
}

export const BUILDER_PRODUCTS: DragBuilderProduct[] = [
  {
    id: 'meals',
    title: 'Готовые блюда',
    shortTitle: 'Готовые блюда',
    stampCode: 'БЛЮДА',
    image: 'assets/products/GIPOPO_Junior_Grechotto_mockup.png',
    imageAlt: 'Готовое блюдо Gipopo Junior — Гречотто',
    isSquareTray: true,
  },
  {
    id: 'pouch',
    title: 'Фруктовые паучи',
    shortTitle: 'Фруктовые паучи',
    stampCode: 'ПАУЧИ',
    image: 'assets/products/gipopo_pouch.png',
    imageAlt: 'Фруктовое пюре Gipopo Natural в пауче',
  },
  {
    id: 'porridge',
    title: 'Молочные каши',
    shortTitle: 'Молочные каши',
    stampCode: 'КАШИ',
    image: 'assets/products/gipopo_porridge.png',
    imageAlt: 'Молочная каша Gipopo Natural 5 злаков',
  },
  {
    id: 'jar',
    title: 'Пюре в стекле',
    shortTitle: 'Пюре в стекле',
    stampCode: 'ПЮРЕ',
    image: 'assets/products/gipopo_jar.png',
    imageAlt: 'Фруктовое пюре Gipopo Natural в стеклянной баночке',
  },
  {
    id: 'pasta',
    title: 'Блюда с пастой',
    shortTitle: 'Блюда с пастой',
    stampCode: 'ПАСТА',
    image: 'assets/products/GIPOPO_Junior_PASTA_chiken_mockup.png',
    imageAlt: 'Готовое блюдо Gipopo Junior — Паста с фрикадельками',
    isSquareTray: true,
  },
];

export const BUILDER_TIERS: DragBuilderTier[] = [
  {
    min: 1,
    badge: '1 продукт',
    shortLabel: '1 · Билет',
    title: 'Билет в розыгрыш',
    desc: '+50 Гипомиль и участие в призах',
  },
  {
    min: 3,
    badge: '3 продукта',
    shortLabel: '3 · Подарок',
    title: 'Гарантированный подарок',
    desc: 'Дорожный органайзер / набор в путь',
  },
  {
    min: 5,
    badge: '5 продуктов',
    shortLabel: '5 · ×2 Сочи Парк',
    title: '×2 шанс на Сочи Парк',
    desc: 'Полный ГипоПаспорт + главный бонус',
  },
];

function getStatusMessage(count: number, expressive: boolean): string {
  if (expressive) {
    if (count >= 5) return 'Открыт ×2 шанс на Сочи Парк!';
    if (count === 4) return 'Ещё 1 продукт до ×2 на Сочи Парк';
    if (count === 3) return 'Открыт подарок в дорогу!';
    if (count === 2) return 'Ещё 1 продукт до подарка';
    if (count === 1) return 'Открыт билет в розыгрыш';
    return 'Перетащите продукты';
  }

  if (count >= 5) {
    return 'Полный ГипоПаспорт! ×2 шанс на Сочи Парк и подарок открыты';
  }
  if (count === 4) {
    return 'Осталась 1 категория — и шансы на Сочи Парк удвоятся';
  }
  if (count === 3) {
    return 'Почти готово! Ещё 2 — и шансы на Сочи Парк удвоятся';
  }
  if (count === 2) {
    return 'Отлично! Ещё 1 категория до гарантированного подарка';
  }
  if (count === 1) {
    return 'Отлично! Добавьте ещё 2 категории до гарантированного подарка';
  }
  return 'Перетащите первый продукт, чтобы открыть бонусы';
}

function createFloatingGhost(imgSrc: string, x: number, y: number): HTMLElement {
  const ghost = document.createElement('div');
  ghost.className = 'gp-drag-ghost passport-v4__ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.position = 'fixed';
  ghost.style.top = '0';
  ghost.style.left = '0';
  ghost.style.zIndex = '950';
  ghost.style.width = '122px';
  ghost.style.height = '122px';
  ghost.style.display = 'flex';
  ghost.style.alignItems = 'center';
  ghost.style.justifyContent = 'center';
  ghost.style.pointerEvents = 'none';
  ghost.style.willChange = 'transform, opacity';
  ghost.style.transition = 'opacity 0.16s ease';
  ghost.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(1.14) rotate(-5deg)`;

  const ghostImg = document.createElement('img');
  ghostImg.src = imgSrc;
  ghostImg.alt = '';
  ghostImg.draggable = false;
  ghostImg.style.maxWidth = '112px';
  ghostImg.style.maxHeight = '112px';
  ghostImg.style.width = 'auto';
  ghostImg.style.height = 'auto';
  ghostImg.style.objectFit = 'contain';
  ghostImg.style.filter = 'drop-shadow(0 24px 28px rgba(0, 45, 114, 0.3))';
  ghost.appendChild(ghostImg);

  document.body.appendChild(ghost);
  return ghost;
}

export function initPassportDragBuilder(scope: ParentNode = document): void {
  const roots = scope.querySelectorAll<HTMLElement>(
    '[data-drag-builder], [data-passport-builder]',
  );

  roots.forEach((root) => {
    if (root.dataset.passportBuilderBound === '1') return;
    root.dataset.passportBuilderBound = '1';

    const dragItems = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[data-drag-item]'),
    );
    const dropZone = root.querySelector<HTMLElement>('[data-drop-zone]');
    const dropSlots = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[data-drop-slot]'),
    );
    const countEl = root.querySelector<HTMLElement>(
      '[data-drag-count], [data-builder-count]',
    );
    const clearBtn = root.querySelector<HTMLButtonElement>(
      '[data-drag-reset], [data-passport-clear]',
    );
    const barEl = root.querySelector<HTMLElement>(
      '[data-drag-bar], [data-builder-bar]',
    );
    const planeEl = root.querySelector<HTMLElement>(
      '[data-drag-plane], [data-builder-plane]',
    );
    const statusEl = root.querySelector<HTMLElement>(
      '[data-drag-status], [data-builder-status]',
    );
    const ticketEl = root.querySelector<HTMLElement>('[data-drag-ticket]');
    const tierEls = Array.from(
      root.querySelectorAll<HTMLElement>('[data-drag-tier], [data-tier-min]'),
    );

    if (!dropZone || dragItems.length === 0 || dropSlots.length === 0) return;

    const total = dropSlots.length;
    const isExpressive = root.hasAttribute('data-drag-builder');
    const countFormat = countEl?.dataset.countFormat || 'of';

    const itemCatalog = new Map<
      string,
      {
        id: string;
        title: string;
        stampCode: string;
        imgSrc: string;
        imgAlt: string;
        isTray: boolean;
      }
    >();

    dragItems.forEach((card) => {
      const id = card.dataset.dragItem || '';
      const img = card.querySelector<HTMLImageElement>('img');
      if (!id || !img) return;
      const meta = BUILDER_PRODUCTS.find((p) => p.id === id);
      itemCatalog.set(id, {
        id,
        title: card.dataset.itemTitle || meta?.title || '',
        stampCode: card.dataset.stampCode || meta?.stampCode || 'GIPOPO',
        imgSrc: img.currentSrc || img.src,
        imgAlt: img.alt || meta?.imageAlt || '',
        isTray: card.dataset.isTray === 'true' || Boolean(meta?.isSquareTray),
      });
    });

    // Starts honestly at 0 of 5
    let selectedIds: string[] = [];
    let suppressNextClick = false;
    let activeGhost: HTMLElement | null = null;

    const isInsideDropZone = (clientX: number, clientY: number): boolean => {
      const rect = dropZone.getBoundingClientRect();
      const pad = 28;
      return (
        clientX >= rect.left - pad &&
        clientX <= rect.right + pad &&
        clientY >= rect.top - pad &&
        clientY <= rect.bottom + pad
      );
    };

    const setDragOverVisual = (over: boolean) => {
      dropZone.classList.toggle('is-drag-over', over);
      root.classList.toggle('is-drag-over', over);
      dropSlots.forEach((slot, idx) => {
        const isNextOpen = over && idx === selectedIds.length;
        slot.classList.toggle('is-next-target', isNextOpen);
      });
    };

    const render = (justAddedIndex = -1) => {
      const count = selectedIds.length;
      const pct = (count / total) * 100;
      const isComplete = count >= total;

      root.dataset.count = String(count);
      dropZone.dataset.count = String(count);
      root.classList.toggle('is-has-items', count > 0);
      root.classList.toggle('is-complete', isComplete);
      dropZone.classList.toggle('is-has-items', count > 0);
      dropZone.classList.toggle('is-complete', isComplete);

      if (ticketEl) {
        ticketEl.classList.toggle('is-unlocked', isComplete);
      }

      if (countEl) {
        countEl.textContent =
          countFormat === 'slash' ? `${count} / ${total}` : `${count} из ${total}`;
        if (justAddedIndex >= 0) {
          const counterParent = countEl.parentElement;
          if (counterParent) {
            counterParent.classList.remove('is-popped');
            void counterParent.offsetWidth;
            counterParent.classList.add('is-popped');
            window.setTimeout(() => {
              counterParent.classList.remove('is-popped');
            }, 220);
          }
        }
      }

      if (clearBtn) {
        clearBtn.hidden = count === 0;
      }

      if (barEl) {
        barEl.style.width = `${pct}%`;
        barEl.setAttribute('aria-valuenow', String(count));
      }

      if (planeEl) {
        planeEl.style.left = `${pct}%`;
      }

      if (statusEl) {
        statusEl.textContent = getStatusMessage(count, isExpressive);
        statusEl.dataset.tierLevel =
          count >= 5 ? '5' : count >= 3 ? '3' : count >= 1 ? '1' : '0';
      }

      tierEls.forEach((tier) => {
        const min = Number(tier.dataset.dragTier || tier.dataset.tierMin || '0');
        tier.classList.toggle('is-unlocked', count >= min);
      });

      // Update floating source products
      dragItems.forEach((card) => {
        const id = card.dataset.dragItem || '';
        const isAdded = selectedIds.includes(id);
        card.classList.toggle('is-added', isAdded);
        card.setAttribute('aria-pressed', isAdded ? 'true' : 'false');
      });

      // Update target slots
      dropSlots.forEach((slot, idx) => {
        const itemId = selectedIds[idx];
        const imgEl = slot.querySelector<HTMLImageElement>('[data-slot-img]');
        const codeEl = slot.querySelector<HTMLElement>('[data-slot-code]');

        if (itemId && itemCatalog.has(itemId)) {
          const item = itemCatalog.get(itemId)!;
          slot.classList.add('is-filled');
          slot.dataset.filledItem = itemId;
          slot.disabled = false;
          slot.setAttribute('aria-label', `Убрать «${item.title}»`);
          slot.title = `Убрать «${item.title}»`;

          if (imgEl) {
            imgEl.src = item.imgSrc;
            imgEl.alt = item.imgAlt;
            imgEl.classList.toggle('is-tray', item.isTray);
            imgEl.classList.toggle('passport-v4__slot-pack--tray', item.isTray);
          }

          if (codeEl) {
            codeEl.textContent = item.stampCode;
          }

          if (idx === justAddedIndex) {
            slot.classList.remove('is-just-dropped');
            void slot.offsetWidth;
            slot.classList.add('is-just-dropped');
            window.setTimeout(() => {
              slot.classList.remove('is-just-dropped');
            }, 390);
          }
        } else {
          slot.classList.remove('is-filled', 'is-just-dropped', 'is-next-target');
          delete slot.dataset.filledItem;
          slot.disabled = true;
          slot.setAttribute('aria-label', `Свободный слот ${idx + 1}`);
          slot.removeAttribute('title');

          if (imgEl) {
            imgEl.removeAttribute('src');
            imgEl.alt = '';
            imgEl.classList.remove('is-tray', 'passport-v4__slot-pack--tray');
          }

          if (codeEl) {
            codeEl.textContent = '';
          }
        }
      });
    };

    const addItem = (id: string) => {
      if (!itemCatalog.has(id) || selectedIds.includes(id) || selectedIds.length >= total) {
        return;
      }
      selectedIds = [...selectedIds, id];
      render(selectedIds.length - 1);
    };

    const removeItem = (id: string) => {
      if (!selectedIds.includes(id)) return;
      selectedIds = selectedIds.filter((existing) => existing !== id);
      render();
    };

    const toggleItem = (id: string) => {
      if (selectedIds.includes(id)) {
        removeItem(id);
      } else {
        addItem(id);
      }
    };

    // Pointer Events drag + instant click/keyboard toggle
    dragItems.forEach((card) => {
      const id = card.dataset.dragItem || '';
      if (!id) return;

      card.addEventListener('click', () => {
        if (suppressNextClick) {
          suppressNextClick = false;
          return;
        }
        toggleItem(id);
      });

      card.addEventListener('pointerdown', (downEvent) => {
        if (downEvent.pointerType === 'mouse' && downEvent.button !== 0) return;
        if (selectedIds.includes(id)) return;

        const item = itemCatalog.get(id);
        if (!item) return;

        const startX = downEvent.clientX;
        const startY = downEvent.clientY;
        const pointerId = downEvent.pointerId;
        let isDragging = false;

        const cleanupListeners = () => {
          window.removeEventListener('pointermove', onPointerMove);
          window.removeEventListener('pointerup', onPointerUp);
          window.removeEventListener('pointercancel', onPointerCancel);
        };

        const finishDrag = (droppedInside: boolean) => {
          cleanupListeners();
          card.classList.remove('is-dragging-source');
          root.classList.remove('is-dragging');
          document.body.classList.remove('is-passport-dragging');
          setDragOverVisual(false);

          if (!isDragging) return;

          suppressNextClick = true;
          window.setTimeout(() => {
            suppressNextClick = false;
          }, 80);

          const ghost = activeGhost;
          activeGhost = null;

          if (droppedInside) {
            ghost?.remove();
            addItem(id);
          } else if (ghost) {
            ghost.style.opacity = '0';
            window.setTimeout(() => {
              ghost.remove();
            }, 170);
          }
        };

        const onPointerMove = (moveEvent: PointerEvent) => {
          if (moveEvent.pointerId !== pointerId) return;

          const dx = moveEvent.clientX - startX;
          const dy = moveEvent.clientY - startY;

          if (!isDragging && Math.hypot(dx, dy) >= 6) {
            isDragging = true;
            card.classList.add('is-dragging-source');
            root.classList.add('is-dragging');
            document.body.classList.add('is-passport-dragging');
            activeGhost = createFloatingGhost(item.imgSrc, moveEvent.clientX, moveEvent.clientY);
          }

          if (isDragging && activeGhost) {
            moveEvent.preventDefault();
            activeGhost.style.transform = `translate3d(${moveEvent.clientX}px, ${moveEvent.clientY}px, 0) translate(-50%, -50%) scale(1.14) rotate(-5deg)`;
            setDragOverVisual(isInsideDropZone(moveEvent.clientX, moveEvent.clientY));
          }
        };

        const onPointerUp = (upEvent: PointerEvent) => {
          if (upEvent.pointerId !== pointerId) return;
          const over = isDragging && isInsideDropZone(upEvent.clientX, upEvent.clientY);
          finishDrag(over);
        };

        const onPointerCancel = (cancelEvent: PointerEvent) => {
          if (cancelEvent.pointerId !== pointerId) return;
          finishDrag(false);
        };

        window.addEventListener('pointermove', onPointerMove, { passive: false });
        window.addEventListener('pointerup', onPointerUp);
        window.addEventListener('pointercancel', onPointerCancel);
      });
    });

    // Clicking a filled slot removes it back to the open sky
    dropSlots.forEach((slot) => {
      slot.addEventListener('click', () => {
        const filledId = slot.dataset.filledItem;
        if (filledId) {
          removeItem(filledId);
        }
      });
    });

    // Reset button returns state to 0 of 5
    clearBtn?.addEventListener('click', () => {
      if (selectedIds.length === 0) return;
      selectedIds = [];
      render();
    });

    render();
  });
}
