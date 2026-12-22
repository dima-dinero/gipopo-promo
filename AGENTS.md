# AGENTS.md — Gipopo Promo («Пузолётики!»)

Проект для дизайна, генерации 3D-визуалов и интерактивной вёрстки промо-лендинга чековой акции **«Пузолётики!»** бренда детского питания **Gipopo** («Черноголовка», задача Jira `SALE-7697`).

## С чего начать любому агенту
1. **Прочитай [`docs/PROJECT_CONTEXT.md`](docs/PROJECT_CONTEXT.md)** — полный самодостаточный бриф из Jira, концепция №1 «Пузолётики!» (механики, призы, инсайты), выжимка из брендбука, разбор референсов и список удалённых архивов на Google Drive. Повторно открывать Jira и внешние ссылки не нужно.
2. **Прочитай [`docs/SITE_CONCEPT.md`](docs/SITE_CONCEPT.md)** — живой концепт структуры сайта (единое небесно-облачное полотно, параллакс с раздвижением облаков, сквозной полёт 3D-бегемотика в самолётике, 12-колоночная сетка и Decision Log по утверждённым блокам).
3. **Готовые продакшен-ассеты в `public/assets/`** (исходники и архивы также хранятся в `assets/` и `materials/`):
   - 3D-ассеты (`public/assets/3d/`): `hippo_plane.png`, `winged_spoon.png`, `cloud_cluster.png`, `sochi_ticket_3d.png`, `step_receipt_v2.png`, `step_prize.png`, `sochi_park_view.jpg`, `prize_comfort.jpg`, `prize_mass.jpg`, `ambient_balloon_3d.png`, `ambient_leaves_3d.png`, `gate_hoop_gold.png`, `gate_hoop_green.png`, `gate_hoop_sky.png`, а также 5 слоёв 2.5D-рига бегемотика (`public/assets/3d/hippo_rig/`: `hippo_base.png`, `hippo_scarf_upper.png`, `hippo_scarf_lower.png`, `hippo_prop_blades.png`, `hippo_prop_cap.png`).
   - Логотип (`public/assets/brand/logo/`): `GIPOPO_Logo_transparent.png`.
   - Продукты (`public/assets/products/`): `GIPOPO_Junior_Grechotto_mockup.png`, `GIPOPO_Junior_PASTA_chiken_mockup.png`, `gipopo_pouch.png`, `gipopo_jar.png`, `gipopo_porridge.png`, `gipopo_yogurt.png`, `gipopo_cookie.png`, `gipopo_water.png`.
   - Фирменные шрифты (`src/assets/fonts/`): `SansRoundedC.otf`, `SansRoundedLightC.otf`.

## Архитектура проекта Astro (`src/`)
- **`src/pages/index.astro`** — единственная чистая продакшен-страница (`/`), собирающая все 9 утверждённых блоков + скролл-полёт + модалку регистрации чека без черновиков и дублей.
- **`src/styles/`** — единая дизайн-система:
  - `tokens.css` — бренд-палитра, шрифты, 12-колоночная сетка (`1200px`, `24px` gutter), 8px-шкала отступов (`--space-*`, `--section-py: 72px`, `--section-header-mb: 40px`), плоские границы и **централизованные Motion Tokens** (`--dur-fast`, `--dur-base`, `--dur-slow`, `--ease-standard`, `--ease-out`, `--ease-in-out`).
  - `ui.css` — общие примитивы (`.gp-grid-12`, `.gp-section`, `.gp-section-header`, `.gp-eyebrow`, `.gp-section-title`, `.gp-section-subtitle`, `.gp-btn-primary`, `.gp-btn-secondary`, `.gp-pill-group`, `.gp-pill-btn`, `.gp-badge`).
  - `main.css` — единое небесное полотно (`.sky-canvas`, `.sky-backdrop`, `.sky-sun-glow`, `.sky-sun-rays`).
- **`src/components/sections/`** — 9 модульных продакшен-секций (у каждой раздельный `.astro` + `.css` с собственным префиксом `.gp-<section>__*`):
  - `Navbar` (`.gp-nav__*`), `Hero` (`#hero`), `Steps` (`#how-it-works`), `FlightGame` (`#flight-board`), `Prizes` (`#prizes`), `Passport` (`#passport`), `Products` (`#products`), `InfoDesk` (`#info-desk`), `SiteFooter` (`#site-footer`).
- **`src/components/motion/`** — сквозные motion-компоненты:
  - `AnimatedHippoPlane.astro` + `.css` — живой 2.5D Canvas-риг бегемотика-пилота (вращающийся пропеллер, развевающийся шарф, моргание) с Zero-FOUC SSR-фоллбэком `hippo_plane.png` и автопаузой вне экрана.
  - `HeroToStepsFlight.astro` + `.css` — скролл-вылет сцены Hero с контрайлом и полёт бегемотика-пилота вдоль маршрута Блока 2 (`Steps`).
  - `SkyAmbientBackdrop.astro` + `.css` — фоновый небесно-облачный и 3D-декоративный слой для блоков 4–7 (`#prizes`, `#passport`, `#products`, `#info-desk`).
- **`src/components/CheckModal.astro` + `.css`** — модальное окно регистрации чека и входа по телефону (`[data-open-check-modal]`), управляемое `src/lib/modal/checkModalController.ts`.
- **`src/lib/`** — интерактивные и motion-контроллеры:
  - `motion/` — `motionTokens.ts`, `smoothScroll.ts`, `cursorDomeHover.ts`, `hippoPlaneRig.ts`, `animatedHippoDom.ts`, `heroEntrance.ts`, `heroToStepsFlight.ts`, `skyAmbientParallax.ts`, `stepsReveal.ts`, `flightGameReveal.ts`, `prizesReveal.ts`, `passportReveal.ts`, `productsReveal.ts`, `infoDeskReveal.ts`, `footerReveal.ts`.
  - Доменные контроллеры — `board/skyArcadeGame.ts`, `modal/checkModalController.ts`, `passport/passportDragBuilder.ts`, `products/productsCatalog.ts`, `info/infoDeskData.ts`.
- **`_drafts/`** (в `.gitignore`) — локальный архив прошлых черновиков, примерочной `workbench` и неиспользуемых ассетов (вне продакшен-сборки `src/`).

## Обязательные правила локальной разработки
1. **ТОЛЬКО внешние `.css`-файлы (критично для Astro 5 / Windows HMR):** во всех `.astro`-файлах под `src/` запрещены inline-теги `<style>`. Стили выносятся в соседний `.css`-файл (`import './ComponentName.css';`).
2. **Единая Motion-система и Zero-FOUC (см. [`docs/MOTION_SYSTEM.md`](docs/MOTION_SYSTEM.md)):**
   - **Все анимируемые на появление элементы обязаны быть скрыты в CSS до первого рендера** через атрибут `data-reveal` и глобальные правила `src/styles/motion.css` (под `html.gp-motion-ready`, который ставится синхронно в `<head>` в `BaseLayout.astro`), чтобы полностью исключить мигание при перезагрузке страницы.
   - **Повторяемое появление только при скролле вниз (Downward-Only Repeatable):** скролл-анимации проигрываются только при прокрутке вниз (`onEnter` в комфортной видимой зоне `top 64%–78%`) и никогда не проигрываются при скролле вверх; тихий сброс обратно в скрытое состояние выполняется только при уходе блока полностью ниже вьюпорта (`onLeaveBack` на `start: 'top bottom'`).
   - **Единые скорости и изинги:** использовать только централизованные токены из `src/styles/tokens.css` (`--dur-fast/base/slow/enter/hero`, `--ease-standard/out/in-out`) и их GSAP-эквиваленты из `src/lib/motion/motionTokens.ts` (`MOTION_DUR`, `MOTION_EASE`, `MOTION_STAGGER`).
   - **Изоляция слоёв `transform`:** скролл-параллакс/вылет, вход `data-reveal` и постоянное парение/дрейф всегда разводятся по вложенным обёрткам, чтобы трансформации не конфликтовали.
   - **Плоский UI:** на UI-плашках и кнопках сохраняем чистую плоскую эстетику без `box-shadow`.
3. **Единая 12-колоночная сетка и переиспользуемый `ui.css`:** новые/изменяемые блоки должны переиспользовать `.gp-section`, `.gp-section-header`, `.gp-btn-primary`, `.gp-btn-secondary`, `.gp-pill-group`, `.gp-grid-12` и шкалу `--space-*` вместо дублирования стилей.
4. **Local-first:** не выполнять `git push` и не деплоить на GitHub Pages, пока пользователь явно не попросит выкладку.

## Главные принципы и красные линии (не нарушать)
- **Единое полотно, без драфтовости:** сайт строится как цельное небесно-облачное путешествие с плавными облачными переходами и параллаксом — без резких «офисных» коробок и без эмодзи вместо графики.
- **Логотип:** только официальный `Gipopo NATURAL` в пазле, без искажений и замены текста внутри. Размещать **только на однотонном фоне** (`#FFFFFF` в хедере, `P349 #046A38` в футере) — **никаких градиентов, облаков, чёрного или серого за логотипом**.
- **Палитра:** основные `#046A38` (`P349`), `#64A70B` (`P369`), `#8FC452` (`70% P369`), `#097607` (`P363`), `#002D72` (`P288` — высотное небо Табло и форма пилота); акценты — `#F59BC0`, `#FF9900`, `#62A8E5`, `#FFE600`, `#99C221`.
- **Маскот:** розовый гладкий 3D-бегемотик **Gipopo** — единственный персонаж бренда (никаких других зверей), не разговаривает (без речевых пузырей), текст поверх него не накладывать, пропорции не искажать.
- **Шрифты и тон:** для `SansRoundedC` задавать `letter-spacing: +0.02em`, `font-kerning: none`, `font-feature-settings: "kern" 0` (по сл. 15 ББ для пар `У/Т/Л/А`); Tone of Voice — тёплый, экспертный, без приторных диминутивов.
- **Юридический дисклеймер:** обязателен в футере и у продуктового блока (текст в `docs/PROJECT_CONTEXT.md`, раздел 4.6).
