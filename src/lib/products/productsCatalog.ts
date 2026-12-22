// Shared Product Catalog & Interactive Filter Controller for Block 6 («Продукты-участники»)
// Supports all 3 variants (V1 Полка в небе, V2 Бортовое меню, V3 По возрасту).
// Uses ONLY verified official Gipopo transparent PNG packshots from public/assets/products/.

export type ProductCategory = 'junior' | 'puree' | 'porridge' | 'snacks';
export type ProductFilterId = 'all' | ProductCategory;
export type ProductAgeCode = '0+' | '4+' | '6+' | '12+' | '3+';
export type AgeStageId = 'all' | '0-5' | '6plus' | '12plus' | '3plus';
export type PackShape = 'tray' | 'pouch' | 'jar' | 'carton' | 'standup' | 'bottle';

export interface GipopoProduct {
  id: string;
  title: string;
  shortTitle: string;
  description: string;
  category: ProductCategory;
  categoryLabel: string;
  ageCode: ProductAgeCode;
  ageBadge: string;
  ageStage: Exclude<AgeStageId, 'all'>;
  ageTone: 'green' | 'sky' | 'gold' | 'berry';
  image: string;
  imageAlt: string;
  packShape: PackShape;
  isFlagship?: boolean;
  isNovelty?: boolean;
}

export interface ProductFilterOption {
  id: ProductFilterId;
  label: string;
}

export interface AgeStageOption {
  id: AgeStageId;
  label: string;
  sublabel: string;
}

export const WHO_DISCLAIMER =
  'Идеальным питанием для ребёнка первого года жизни является грудное молоко. Продукция Gipopo Junior (готовые блюда) рекомендована для детей с 12 месяцев; прикорм — в соответствии с возрастной маркировкой на упаковке. Перед началом прикорма необходима консультация специалиста. Товар сертифицирован.';

export const RETAIL_CHANNELS = [
  'Детский мир',
  'Ozon',
  'Wildberries',
  'Пятёрочка',
  'Магнит',
] as const;

export const PRODUCT_CATEGORY_FILTERS: ProductFilterOption[] = [
  { id: 'all', label: 'Все' },
  { id: 'junior', label: 'Готовые блюда 12+' },
  { id: 'puree', label: 'Паучи и пюре' },
  { id: 'porridge', label: 'Каши' },
  { id: 'snacks', label: 'Снеки и вода' },
];

export const PRODUCT_COMPACT_FILTERS: ProductFilterOption[] = [
  { id: 'all', label: 'Все' },
  { id: 'junior', label: 'Готовые блюда' },
  { id: 'puree', label: 'Пюре' },
  { id: 'porridge', label: 'Каши' },
  { id: 'snacks', label: 'Снеки и вода' },
];

export const PRODUCT_AGE_FILTERS: AgeStageOption[] = [
  { id: 'all', label: 'Все', sublabel: 'Весь борт' },
  { id: '0-5', label: '0–5 мес.', sublabel: 'Первый прикорм' },
  { id: '6plus', label: '6+ мес.', sublabel: 'Новые вкусы' },
  { id: '12plus', label: '12+ мес. · Junior', sublabel: 'Готовые блюда' },
  { id: '3plus', label: '3+ года', sublabel: 'Снеки в путь' },
];

export const PRODUCTS_CATALOG: GipopoProduct[] = [
  {
    id: 'junior-grechotto',
    title: 'Гречотто с говядиной',
    shortTitle: 'Гречотто 12+',
    description: 'Готовое блюдо с фрикадельками в удобной тарелочке',
    category: 'junior',
    categoryLabel: 'Готовые блюда',
    ageCode: '12+',
    ageBadge: '12+ мес.',
    ageStage: '12plus',
    ageTone: 'green',
    image: 'assets/products/GIPOPO_Junior_Grechotto_mockup.png',
    imageAlt: 'Готовое блюдо Gipopo Junior — Гречотто с фрикадельками из говядины, 12+',
    packShape: 'tray',
    isFlagship: true,
  },
  {
    id: 'junior-pasta',
    title: 'Паста с цыплёнком',
    shortTitle: 'Паста 12+',
    description: 'Нежная паста с фрикадельками в томатном соусе',
    category: 'junior',
    categoryLabel: 'Готовые блюда',
    ageCode: '12+',
    ageBadge: '12+ мес.',
    ageStage: '12plus',
    ageTone: 'green',
    image: 'assets/products/GIPOPO_Junior_PASTA_chiken_mockup.png',
    imageAlt: 'Готовое блюдо Gipopo Junior — Паста с фрикадельками из цыплёнка, 12+',
    packShape: 'tray',
    isFlagship: true,
  },
  {
    id: 'pouch-fruit-salad',
    title: 'Фруктовый салатик',
    shortTitle: 'Фруктовый пауч',
    description: 'Натуральное фруктовое пюре в мягком пауче в путь',
    category: 'puree',
    categoryLabel: 'Паучи и пюре',
    ageCode: '6+',
    ageBadge: '6+ мес.',
    ageStage: '6plus',
    ageTone: 'gold',
    image: 'assets/products/gipopo_pouch.png',
    imageAlt: 'Фруктовое пюре Gipopo Natural Фруктовый салатик в мягкой упаковке, 6+',
    packShape: 'pouch',
  },
  {
    id: 'jar-apple',
    title: 'Пюре «Яблоко»',
    shortTitle: 'Пюре в стекле',
    description: 'Первый прикорм из спелых яблок без сахара и ГМО',
    category: 'puree',
    categoryLabel: 'Паучи и пюре',
    ageCode: '4+',
    ageBadge: '4+ мес.',
    ageStage: '0-5',
    ageTone: 'sky',
    image: 'assets/products/gipopo_jar.png',
    imageAlt: 'Фруктовое пюре Gipopo Natural Яблоко в стеклянной баночке, 4+',
    packShape: 'jar',
  },
  {
    id: 'porridge-five-grains',
    title: 'Кашка «5 злаков»',
    shortTitle: 'Кашка 5 злаков',
    description: 'Готовая молочная кашка с пребиотиками для сна',
    category: 'porridge',
    categoryLabel: 'Каши',
    ageCode: '6+',
    ageBadge: '6+ мес.',
    ageStage: '6plus',
    ageTone: 'gold',
    image: 'assets/products/gipopo_porridge.png',
    imageAlt: 'Молочная кашка Gipopo Natural 5 злаков с пребиотиком, 6+',
    packShape: 'carton',
  },
  {
    id: 'snack-yogurt-drops',
    title: 'Йогуртовые капельки',
    shortTitle: 'Йогуртовые капли',
    description: 'Воздушный снек из йогурта, клубники и банана',
    category: 'snacks',
    categoryLabel: 'Снеки и вода',
    ageCode: '3+',
    ageBadge: '3+ года',
    ageStage: '3plus',
    ageTone: 'berry',
    image: 'assets/products/gipopo_yogurt.png',
    imageAlt: 'Йогуртовые капельки Gipopo Junior клубника и банан, 3+ года',
    packShape: 'standup',
    isNovelty: true,
  },
  {
    id: 'snack-banana-cookie',
    title: 'Печенье с бананом',
    shortTitle: 'Печенье банан',
    description: 'Нежное детское печенье без пальмового масла',
    category: 'snacks',
    categoryLabel: 'Снеки и вода',
    ageCode: '6+',
    ageBadge: '6+ мес.',
    ageStage: '6plus',
    ageTone: 'gold',
    image: 'assets/products/gipopo_cookie.png',
    imageAlt: 'Печенье детское Gipopo Natural банан и ваниль, 6+',
    packShape: 'standup',
  },
  {
    id: 'drink-water',
    title: 'Вода артезианская',
    shortTitle: 'Вода 0,33 л',
    description: 'Чистая детская вода со спортивной крышкой в путь',
    category: 'snacks',
    categoryLabel: 'Снеки и вода',
    ageCode: '0+',
    ageBadge: '0+ мес.',
    ageStage: '0-5',
    ageTone: 'sky',
    image: 'assets/products/gipopo_water.png',
    imageAlt: 'Вода детская артезианская Gipopo 0,33 л со спортивной крышкой, 0+',
    packShape: 'bottle',
  },
];

export function initProductsFilter(scope: ParentNode = document): void {
  const roots = scope.querySelectorAll<HTMLElement>('[data-products-filter-root]');

  roots.forEach((root) => {
    if (root.dataset.productsFilterBound === '1') return;
    root.dataset.productsFilterBound = '1';

    const filterAttr = root.dataset.filterAttr || 'category';
    const buttons = Array.from(
      root.querySelectorAll<HTMLButtonElement>('[data-filter-btn]'),
    );
    const cards = Array.from(
      root.querySelectorAll<HTMLElement>('[data-product-card]'),
    );
    const emptyEl = root.querySelector<HTMLElement>('[data-products-empty]');

    if (buttons.length === 0 || cards.length === 0) return;

    const applyFilter = (value: string, emitEvent = false) => {
      let visibleCount = 0;

      buttons.forEach((btn) => {
        const isActive = btn.dataset.filterBtn === value;
        btn.classList.toggle('is-active', isActive);
        btn.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });

      cards.forEach((card) => {
        const cardVal =
          filterAttr === 'ageStage' ? card.dataset.ageStage : card.dataset.category;
        const isVisible = value === 'all' || cardVal === value;
        card.classList.toggle('is-hidden', !isVisible);
        card.hidden = !isVisible;
        if (isVisible) visibleCount += 1;
      });

      root.dataset.activeFilter = value;
      root.dataset.visibleCount = String(visibleCount);

      if (emptyEl) {
        emptyEl.hidden = visibleCount > 0;
      }

      if (emitEvent) {
        root.dispatchEvent(
          new CustomEvent('gp:products-filtered', {
            bubbles: true,
            detail: { filter: value, visibleCount },
          }),
        );
      }
    };

    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.filterBtn || 'all';
        if (val === root.dataset.activeFilter) return;
        applyFilter(val, true);
      });
    });

    const initialActive =
      buttons.find((btn) => btn.classList.contains('is-active'))?.dataset.filterBtn ||
      'all';
    applyFilter(initialActive, false);
  });
}
