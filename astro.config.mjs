import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://dima-dinero.github.io',
  base: '/gipopo-promo',
  devToolbar: {
    enabled: false,
  },
  build: {
    assets: '_astro',
  },
});
