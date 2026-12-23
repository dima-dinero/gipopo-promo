// Product Catalog & Interactive Filter Controller for Block 6 («Продукты-участники»)
// Uses ONLY verified official Gipopo transparent WebP packshots from public/assets/products/.

export type ProductCategory = 'junior' | 'puree' | 'porridge' | 'snacks';
export type ProductFilterId = 'all' | ProductCategory;
export type ProductAgeCode = '0+' | '4+' | '6+' | '12+' | '3+';
export type PackShape = 'tray' | 'pouch' | 'jar' | 'carton' | 'standup' | 'bottle';

export interface GipopoProduct {
  id: string;
  title: string;
  description: string;
  category: ProductCategory;
  ageCode: ProductAgeCode;
  ageBadge: string;
  ageTone: 'green' | 'sky' | 'gold' | 'berry';
  image: string;
  imageWidth: number;
  imageHeight: number;
  imageAlt: string;
  packShape: PackShape;
}

export interface ProductFilterOption {
  id: ProductFilterId;
  label: string;
}

export const WHO_DISCLAIMER =
  'Идеальным питанием для ребёнка первого года жизни является грудное молоко. Продукция Gipopo Junior (готовые блюда) рекомендована для детей с 12 месяцев; прикорм — в соответствии с возрастной маркировкой на упаковке. Перед началом прикорма необходима консультация специалиста. Товар сертифицирован.';

export const PRODUCT_CATEGORY_FILTERS: ProductFilterOption[] = [
  { id: 'all', label: 'Все' },
  { id: 'junior', label: 'Готовые блюда 12+' },
  { id: 'puree', label: 'Паучи и пюре' },
  { id: 'porridge', label: 'Каши' },
  { id: 'snacks', label: 'Снеки и вода' },
];

export const PRODUCTS_CATALOG: GipopoProduct[] = [
  {
    id: 'junior-grechotto',
    title: 'Гречотто с говядиной',
    description: 'Готовое блюдо с\u00A0фрикадельками в\u00A0удобной тарелочке',
    category: 'junior',
    ageCode: '12+',
    ageBadge: '12+ мес.',
    ageTone: 'green',
    image: 'assets/products/GIPOPO_Junior_Grechotto_mockup.webp',
    imageWidth: 1024,
    imageHeight: 1024,
    imageAlt: 'Готовое блюдо Gipopo Junior — Гречотто с фрикадельками из говядины, 12+',
    packShape: 'tray',
  },
  {
    id: 'junior-pasta',
    title: 'Паста с цыплёнком',
    description: 'Нежная паста с\u00A0фрикадельками в\u00A0томатном соусе',
    category: 'junior',
    ageCode: '12+',
    ageBadge: '12+ мес.',
    ageTone: 'green',
    image: 'assets/products/GIPOPO_Junior_PASTA_chiken_mockup.webp',
    imageWidth: 1024,
    imageHeight: 1024,
    imageAlt: 'Готовое блюдо Gipopo Junior — Паста с фрикадельками из цыплёнка, 12+',
    packShape: 'tray',
  },
  {
    id: 'pouch-fruit-salad',
    title: 'Фруктовый салатик',
    description: 'Натуральное фруктовое пюре в\u00A0мягком пауче в\u00A0путь',
    category: 'puree',
    ageCode: '6+',
    ageBadge: '6+ мес.',
    ageTone: 'gold',
    image: 'assets/products/gipopo_pouch.webp',
    imageWidth: 353,
    imageHeight: 640,
    imageAlt: 'Фруктовое пюре Gipopo Natural Фруктовый салатик в мягкой упаковке, 6+',
    packShape: 'pouch',
  },
  {
    id: 'jar-apple',
    title: 'Пюре «Яблоко»',
    description: 'Первый прикорм из\u00A0спелых яблок без\u00A0сахара и\u00A0ГМО',
    category: 'puree',
    ageCode: '4+',
    ageBadge: '4+ мес.',
    ageTone: 'sky',
    image: 'assets/products/gipopo_jar.webp',
    imageWidth: 532,
    imageHeight: 628,
    imageAlt: 'Фруктовое пюре Gipopo Natural Яблоко в стеклянной баночке, 4+',
    packShape: 'jar',
  },
  {
    id: 'porridge-five-grains',
    title: 'Кашка «5 злаков»',
    description: 'Готовая молочная кашка с\u00A0пребиотиками для\u00A0сна',
    category: 'porridge',
    ageCode: '6+',
    ageBadge: '6+ мес.',
    ageTone: 'gold',
    image: 'assets/products/gipopo_porridge.webp',
    imageWidth: 498,
    imageHeight: 640,
    imageAlt: 'Молочная кашка Gipopo Natural 5 злаков с пребиотиком, 6+',
    packShape: 'carton',
  },
  {
    id: 'snack-yogurt-drops',
    title: 'Йогуртовые капельки',
    description: 'Воздушный снек из\u00A0йогурта, клубники и\u00A0банана',
    category: 'snacks',
    ageCode: '3+',
    ageBadge: '3+ года',
    ageTone: 'berry',
    image: 'assets/products/gipopo_yogurt.webp',
    imageWidth: 599,
    imageHeight: 790,
    imageAlt: 'Йогуртовые капельки Gipopo Junior клубника и банан, 3+ года',
    packShape: 'standup',
  },
  {
    id: 'snack-banana-cookie',
    title: 'Печенье с бананом',
    description: 'Нежное детское печенье без\u00A0пальмового масла',
    category: 'snacks',
    ageCode: '6+',
    ageBadge: '6+ мес.',
    ageTone: 'gold',
    image: 'assets/products/gipopo_cookie.webp',
    imageWidth: 594,
    imageHeight: 769,
    imageAlt: 'Печенье детское Gipopo Natural банан и ваниль, 6+',
    packShape: 'standup',
  },
  {
    id: 'drink-water',
    title: 'Вода артезианская',
    description: 'Детская вода в\u00A0удобной бутылочке со\u00A0спортивной крышкой',
    category: 'snacks',
    ageCode: '0+',
    ageBadge: '0+ мес.',
    ageTone: 'sky',
    image: 'assets/products/gipopo_water.webp',
    imageWidth: 248,
    imageHeight: 790,
    imageAlt: 'Вода детская артезианская Gipopo 0,33 л со спортивной крышкой, 0+',
    packShape: 'bottle',
  },
];

export function initProductsFilter(scope: ParentNode = document): void {
  const roots = scope.querySelectorAll<HTMLElement>('[data-products-filter-root]');

  roots.forEach((root) => {
    if (root.dataset.productsFilterBound === '1') return;
    root.dataset.productsFilterBound = '1';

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
        const isVisible = value === 'all' || card.dataset.category === value;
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
