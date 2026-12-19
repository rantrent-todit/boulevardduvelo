import { defineConfig } from 'astro/config';
import tailwind from '@astrojs/tailwind';
import sitemap from '@astrojs/sitemap';
import { siteConfig } from './src/config/site.config';

// https://astro.build/config
export default defineConfig({
  site: siteConfig.siteDomain,
  output: 'static',
  trailingSlash: 'always',
  redirects: {
    // Redirections 301 des anciens slugs produits dédoublonnés (même ASIN)
    '/avis/lohang-velo-electrique-vtt-26-pouces/': '/avis/lohang-vtt-electrique-26-pouces/',
    '/avis/lohang-velo-electrique-vtt-26/': '/avis/lohang-vtt-electrique-26-pouces/',
    '/avis/lohang-velo-electrique-vtt/': '/avis/lohang-vtt-electrique-26-pouces/',
    '/avis/lohang-vtt-electrique-26/': '/avis/lohang-vtt-electrique-26-pouces/',
    '/avis/lohang-vtt-electrique-adultes-26-pouces/': '/avis/lohang-vtt-electrique-26-pouces/',
    '/avis/touroll-j1j1-st-velo-electrique/': '/avis/touroll-j1/',
    '/avis/touroll-j1j1-st/': '/avis/touroll-j1/',
    '/avis/yose-power-kit-de-conversion-vae/': '/avis/yose-power-kit-de-conversion-velo-electrique/',
    '/comparatifs/velo-longtail-electrique/': '/comparatifs/velo-electrique-biplace/',
    '/comparatifs/velo-electrique-2-places/': '/comparatifs/velo-electrique-biplace/',
    '/comparatifs/velo-electrique-pour-femme/': '/',
    '/velo-electrique-pour-femme/': '/',
    '/velo-electrique-sans-pedale/': '/comparatifs/velo-electrique-sans-pedale/',
  },
  integrations: [tailwind(), sitemap()],
});
