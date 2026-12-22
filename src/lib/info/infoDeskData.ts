// Shared Winners, FAQ Data & Interactive Controller for Block 7 («Стойка информации»)
// Supports all 3 variants: V1 (Две колонки), V2 (Вкладки), V3 (Поэтапно).

export type WinnerTier = 'super' | 'weekly' | 'mass';
export type WinnerFilterId = 'all' | WinnerTier;

export interface DemoWinner {
  id: string;
  date: string;
  ticket: string;
  name: string;
  phone: string;
  city: string;
  tier: WinnerTier;
  tierLabel: string;
  prize: string;
}

export interface WinnerFilterOption {
  id: WinnerFilterId;
  label: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const HOTLINE_PHONE = '+7 (800) 700-45-39';
export const HOTLINE_HREF = 'tel:+78007004539';

export const WINNER_TIER_FILTERS: WinnerFilterOption[] = [
  { id: 'all', label: 'Все' },
  { id: 'super', label: 'Сочи Парк' },
  { id: 'weekly', label: 'Еженедельные' },
  { id: 'mass', label: 'Подарки' },
];

export const DEMO_WINNERS: DemoWinner[] = [
  {
    id: 'w-01',
    date: '14.07.2026',
    ticket: 'GP-2026-0418',
    name: 'Анна К.',
    phone: '+7 (916) ***-**-42',
    city: 'Москва',
    tier: 'super',
    tierLabel: 'Суперприз',
    prize: '7 дней в Сочи Парке на семью',
  },
  {
    id: 'w-02',
    date: '12.07.2026',
    ticket: 'GP-2026-0394',
    name: 'Дмитрий С.',
    phone: '+7 (921) ***-**-18',
    city: 'Санкт-Петербург',
    tier: 'weekly',
    tierLabel: 'Еженедельный',
    prize: 'Компактная коляска для путешествий',
  },
  {
    id: 'w-03',
    date: '10.07.2026',
    ticket: 'GP-2026-0371',
    name: 'Алина М.',
    phone: '+7 (917) ***-**-65',
    city: 'Казань',
    tier: 'weekly',
    tierLabel: 'Еженедельный',
    prize: 'Детское автокресло Isofix',
  },
  {
    id: 'w-04',
    date: '09.07.2026',
    ticket: 'GP-2026-0352',
    name: 'Екатерина В.',
    phone: '+7 (912) ***-**-09',
    city: 'Екатеринбург',
    tier: 'mass',
    tierLabel: 'Подарок в путь',
    prize: 'Дорожный органайзер + поильник Gipopo',
  },
  {
    id: 'w-05',
    date: '07.07.2026',
    ticket: 'GP-2026-0319',
    name: 'Ольга Н.',
    phone: '+7 (913) ***-**-74',
    city: 'Новосибирск',
    tier: 'weekly',
    tierLabel: 'Еженедельный',
    prize: 'Чемодан-каталка для малыша',
  },
  {
    id: 'w-06',
    date: '05.07.2026',
    ticket: 'GP-2026-0288',
    name: 'Мария П.',
    phone: '+7 (918) ***-**-31',
    city: 'Краснодар',
    tier: 'mass',
    tierLabel: 'Подарок в путь',
    prize: 'Нагрудник «Гипопо — юный пилот» + контейнер',
  },
  {
    id: 'w-07',
    date: '03.07.2026',
    ticket: 'GP-2026-0264',
    name: 'Сергей Л.',
    phone: '+7 (910) ***-**-56',
    city: 'Нижний Новгород',
    tier: 'weekly',
    tierLabel: 'Еженедельный',
    prize: 'Сертификат 15 000 ₽ в «Детский мир»',
  },
  {
    id: 'w-08',
    date: '01.07.2026',
    ticket: 'GP-2026-0237',
    name: 'Наталья Р.',
    phone: '+7 (927) ***-**-83',
    city: 'Самара',
    tier: 'mass',
    tierLabel: 'Подарок в путь',
    prize: 'Контейнер для снеков и поильник в дорогу',
  },
  {
    id: 'w-09',
    date: '28.06.2026',
    ticket: 'GP-2026-0195',
    name: 'Тимур Г.',
    phone: '+7 (917) ***-**-20',
    city: 'Уфа',
    tier: 'mass',
    tierLabel: 'Подарок в путь',
    prize: 'Многоразовые наклейки и мини-игры для дороги',
  },
  {
    id: 'w-10',
    date: '25.06.2026',
    ticket: 'GP-2026-0162',
    name: 'Юлия Д.',
    phone: '+7 (928) ***-**-47',
    city: 'Ростов-на-Дону',
    tier: 'mass',
    tierLabel: 'Подарок в путь',
    prize: 'Дорожный органайзер + поильник Gipopo',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-products',
    question: 'Какие продукты Gipopo участвуют в акции?',
    answer:
      'В акции участвует вся линейка бренда: готовые блюда Gipopo Junior 12+, фруктовые, овощные и мясные пюре в паучах и стекле, сухие и жидкие каши, детские снеки, йогуртовые капельки и артезианская вода. Достаточно одного любого продукта Gipopo в чеке.',
  },
  {
    id: 'faq-marketplaces',
    question: 'Как загрузить чек с Ozon или Wildberries?',
    answer:
      'Откройте электронный чек в разделе заказов вашего маркетплейса, сохраните PDF-файл или чёткий скриншот с QR-кодом и прикрепите его во вкладке «Ozon / WB» в окне регистрации чека на сайте.',
  },
  {
    id: 'faq-fns',
    question: 'Сколько длится проверка чека через ФНС?',
    answer:
      'Обычно проверка занимает от нескольких минут до 3–5 рабочих дней. Сразу после подтверждения ФНС чек автоматически приносит посадочный талон, +50 Гипомиль и штамп соответствующей категории в ГипоПаспорт.',
  },
  {
    id: 'faq-passport',
    question: 'Зачем собирать штампы в ГипоПаспорте?',
    answer:
      'Каждый новый вид продукции Gipopo открывает штамп в паспорте путешественника: 1 категория даёт посадочный талон на розыгрыш, 3 категории — гарантированный подарок в дорогу, 5 категорий — удвоенный шанс (×2) на главный приз в Сочи Парк.',
  },
  {
    id: 'faq-multiple',
    question: 'Можно ли участвовать с несколькими чеками?',
    answer:
      'Да, вы можете регистрировать новые чеки на протяжении всей акции. Чем больше подтверждённых покупок, тем больше Гипомиль и посадочных талонов в еженедельных и главном розыгрышах. Система автоматически проверяет дубликаты и отменённые заказы.',
  },
  {
    id: 'faq-prizes',
    question: 'Как узнать о выигрыше и получить приз?',
    answer:
      'Итоги каждого розыгрыша публикуются в списке победителей на этой странице, а также приходят в SMS и на электронную почту, указанную при регистрации. Доставка призов по всей России осуществляется за счёт организатора.',
  },
  {
    id: 'faq-support',
    question: 'Куда обратиться, если возник вопрос по чеку или призу?',
    answer:
      'Позвоните на бесплатную горячую линию Gipopo по номеру +7 (800) 700-45-39 (ежедневно) или напишите в службу поддержки через форму обратной связи в личном кабинете — специалисты помогут с проверкой чека и доставкой.',
  },
];

export function buildWinnerSearchText(winner: DemoWinner): string {
  return [
    winner.name,
    winner.phone,
    winner.city,
    winner.ticket,
    winner.prize,
    winner.date,
    winner.tierLabel,
  ]
    .join(' ')
    .toLowerCase();
}

export function extractDigits(value: string): string {
  return value.replace(/\D/g, '');
}

function formatWinnerCount(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} рейс`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} рейса`;
  return `${count} рейсов`;
}

export function initInfoDesk(scope: ParentNode = document): void {
  const roots = scope.querySelectorAll<HTMLElement>('[data-info-root]');

  roots.forEach((root) => {
    if (root.dataset.infoDeskBound === '1') return;
    root.dataset.infoDeskBound = '1';

    // 1. Live Winner Search + Tier Filter
    const searchInput = root.querySelector<HTMLInputElement>('[data-winner-search]');
    const clearBtn = root.querySelector<HTMLButtonElement>('[data-winner-search-clear]');
    const filterButtons = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[data-winner-filter]'),
    );
    const winnerItems = Array.from(
      root.querySelectorAll<HTMLElement>('[data-winner-item]'),
    );
    const emptyEl = root.querySelector<HTMLElement>('[data-winner-empty]');
    const countEl = root.querySelector<HTMLElement>('[data-winner-count]');

    let activeTier: string =
      filterButtons.find((btn) => btn.classList.contains('is-active'))?.dataset.winnerFilter ||
      'all';
    let searchQuery = '';

    const applyWinnerFilters = (
      emitEvent = false,
      source: 'tier' | 'search' | 'clear' = 'tier',
    ) => {
      const normalizedQuery = searchQuery.trim().toLowerCase();
      const queryDigits = extractDigits(normalizedQuery);
      let visibleCount = 0;

      filterButtons.forEach((btn) => {
        const isActive = (btn.dataset.winnerFilter || 'all') === activeTier;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });

      if (clearBtn) {
        clearBtn.hidden = normalizedQuery.length === 0;
      }

      winnerItems.forEach((item) => {
        const itemTier = item.dataset.winnerTier || '';
        const itemText = item.dataset.searchText || '';
        const itemDigits = item.dataset.searchDigits || '';

        const matchesTier = activeTier === 'all' || itemTier === activeTier;
        let matchesSearch = true;

        if (normalizedQuery.length > 0) {
          const textMatch = itemText.includes(normalizedQuery);
          const digitMatch = queryDigits.length > 0 && itemDigits.includes(queryDigits);
          matchesSearch = textMatch || digitMatch;
        }

        const isVisible = matchesTier && matchesSearch;
        item.hidden = !isVisible;
        item.classList.toggle('is-hidden', !isVisible);
        if (isVisible) visibleCount += 1;
      });

      if (emptyEl) {
        emptyEl.hidden = visibleCount > 0;
      }

      if (countEl) {
        countEl.textContent = formatWinnerCount(visibleCount);
      }

      root.dataset.activeTier = activeTier;
      root.dataset.visibleWinners = String(visibleCount);

      if (emitEvent) {
        root.dispatchEvent(
          new CustomEvent('gp:info-winners-filtered', {
            bubbles: true,
            detail: { tier: activeTier, query: normalizedQuery, visibleCount, source },
          }),
        );
      }
    };

    filterButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTier = btn.dataset.winnerFilter || 'all';
        if (nextTier === activeTier) return;
        activeTier = nextTier;
        applyWinnerFilters(true, 'tier');
      });
    });

    if (searchInput) {
      searchInput.addEventListener('input', () => {
        searchQuery = searchInput.value;
        applyWinnerFilters(true, 'search');
      });
    }

    if (clearBtn && searchInput) {
      clearBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        applyWinnerFilters(true, 'clear');
        searchInput.focus();
      });
    }

    if (winnerItems.length > 0) {
      applyWinnerFilters(false, 'tier');
    }

    // 2. Accessible FAQ Accordion
    const faqTriggers = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[data-faq-trigger]'),
    );
    const faqMode = root.dataset.faqMode || 'single';

    const setFaqItemState = (
      trigger: HTMLButtonElement,
      open: boolean,
    ): { item: HTMLElement | null; panel: HTMLElement | null } => {
      const item = trigger.closest<HTMLElement>('[data-faq-item]');
      const panelId = trigger.getAttribute('aria-controls');
      const panel = panelId
        ? root.querySelector<HTMLElement>(`#${CSS.escape(panelId)}`)
        : item?.querySelector<HTMLElement>('[data-faq-panel]') ?? null;

      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (item) {
        item.classList.toggle('is-open', open);
      }
      if (panel) {
        panel.hidden = !open;
      }

      return { item, panel };
    };

    faqTriggers.forEach((trigger) => {
      trigger.addEventListener('click', () => {
        const isCurrentlyOpen = trigger.getAttribute('aria-expanded') === 'true';
        const nextOpen = !isCurrentlyOpen;

        if (faqMode === 'single' && nextOpen) {
          const list = trigger.closest<HTMLElement>('[data-faq-list]') || root;
          list
            .querySelectorAll<HTMLButtonElement>('[data-faq-trigger]')
            .forEach((sibling) => {
              if (sibling !== trigger) {
                setFaqItemState(sibling, false);
              }
            });
        }

        const { item, panel } = setFaqItemState(trigger, nextOpen);
        root.dispatchEvent(
          new CustomEvent('gp:info-faq-toggle', {
            bubbles: true,
            detail: { open: nextOpen, item, panel },
          }),
        );
      });
    });

    // 3. Section Mode Tabs (used in Variant 2 Tabbed Lounge)
    const tabButtons = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[data-info-tab]'),
    );
    const tabPanels = Array.from(
      root.querySelectorAll<HTMLElement>('[data-info-panel]'),
    );

    if (tabButtons.length > 0 && tabPanels.length > 0) {
      const activateTab = (tabId: string, emitEvent = false) => {
        tabButtons.forEach((tab) => {
          const isMatch = tab.dataset.infoTab === tabId;
          tab.classList.toggle('is-active', isMatch);
          tab.setAttribute('aria-selected', isMatch ? 'true' : 'false');
        });

        tabPanels.forEach((panel) => {
          const isMatch = panel.dataset.infoPanel === tabId;
          panel.classList.toggle('is-active', isMatch);
          panel.hidden = !isMatch;
        });

        root.dataset.activeInfoTab = tabId;

        if (emitEvent) {
          root.dispatchEvent(
            new CustomEvent('gp:info-tab-change', {
              bubbles: true,
              detail: { tabId },
            }),
          );
        }
      };

      tabButtons.forEach((tab) => {
        tab.addEventListener('click', () => {
          const tabId = tab.dataset.infoTab;
          if (!tabId || tabId === root.dataset.activeInfoTab) return;
          activateTab(tabId, true);
        });
      });

      const initialTab =
        tabButtons.find((tab) => tab.classList.contains('is-active'))?.dataset.infoTab ||
        tabButtons[0]?.dataset.infoTab;
      if (initialTab) activateTab(initialTab, false);
    }
  });
}
