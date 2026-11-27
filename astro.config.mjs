import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';

// Sajt živi na https://cheef30.github.io/kafeterija-mlin/
// Ako se kasnije pređe na sopstveni domen: site = 'https://domen.rs', base = '/'.
// Preact se koristi samo za admin panel (/admin/); javne strane nemaju framework na klijentu.
export default defineConfig({
  site: 'https://cheef30.github.io',
  base: '/kafeterija-mlin',
  trailingSlash: 'ignore',
  integrations: [preact({ include: ['**/src/admin/*.tsx'] })],
  build: { format: 'directory', inlineStylesheets: 'always' },
  compressHTML: true,
  devToolbar: { enabled: false },
});
