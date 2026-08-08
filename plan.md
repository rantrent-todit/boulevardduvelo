# Plan de Développement — boulevardduvelo.fr

## 🏗️ Phase 1 : Initialisation & Configuration
- [x] Initialiser le projet Astro (v5+) : `npm create astro@latest`
- [x] Installer Tailwind CSS et le plugin Typography : `npx astro add tailwind` + `npm install @tailwindcss/typography`
- [x] Configurer `astro.config.mjs` :
    - [x] Activer `trailingSlash: 'always'`
    - [x] Configurer le `site` URL pour la génération du sitemap
- [x] Configurer `tailwind.config.mjs` (Customized in global.css for Tailwind 4) :
    - [x] Ajouter la palette de couleurs (Slate & Blue)
    - [x] Définir les arrondis `rounded-3xl`
    - [x] Configurer la police `Plus Jakarta Sans`
- [x] Créer la structure des dossiers dans `src/content/` :
    - [x] `produits/`
    - [x] `categories/`
- [x] Créer le fichier `.htaccess` dans `public/` pour les redirections Apache (o2switch)

## 🗂️ Phase 2 : Gestion du Contenu (Collections)
- [x] Définir le schéma dans `src/content/config.ts` :
    - [x] Collection `produits` (titre, description_courte, description_longue, image_url, lien_affiliation, categories, etc.)
    - [x] Collection `categories` (titre_seo, description_seo, faq)
- [x] Créer des fichiers de test :
    - [x] `src/content/produits/velo-test-1.md`
    - [x] `src/content/categories/vtt-electrique.md` (pour tester l'écrasement SEO)
- [x] Implémenter la fonction utilitaire `slugify()` pour garantir des URLs propres et cohérentes

## 🎨 Phase 3 : Layouts & Composants Core
- [x] Créer `src/layouts/Layout.astro` :
    - [x] Gestion dynamique des balises `<title>` et `<meta name="description">`
    - [x] Balises Canoniques automatiques (avec trailing slash)
    - [x] Open Graph & Twitter Cards (meta tags)
    - [x] Intégration de Google Fonts (Plus Jakarta Sans)
    - [x] Header (Logo + Navigation)
    - [x] Footer (Liens légaux + Disclosure affiliation)
- [x] Créer `src/components/BoutonAmazon.astro` :
    - [x] Style "Vérifiez le prix sur Amazon"
    - [x] Tag affiliation inclus (`amazonwp0b-21`)
- [x] Créer `src/components/CarteApercu.astro` :
    - [x] Design carte produit (shadow, rounded-3xl)
    - [x] Image optimisée et description courte
- [x] Créer `src/components/Breadcrumb.astro` :
    - [x] Support JSON-LD BreadcrumbList
    - [x] Design adaptatif (text-ellipsis sur mobile)

## 📄 Phase 4 : Développement des Pages
- [x] **Accueil (`/`) :** Hero section, grille des derniers produits, liens vers les grandes catégories
- [x] **Listing Avis (`/avis/`) :** Grille complète de tous les produits
- [x] **Fiche Produit (`/avis/[slug]/`) :**
    - [x] Affichage complet du Markdown
    - [x] Données structurées `Product` (JSON-LD)
    - [x] Produits similaires (même catégorie)
    - [x] Sticky CTA "Vérifiez le prix" sur Mobile
- [x] **Listing Comparatifs (`/comparatifs/`) :** Grille des catégories générée dynamiquement à partir des produits
- [x] **Page Comparatif (`/comparatifs/[slug]/`) :**
    - [x] Top 10 des produits de la catégorie
    - [x] Fusion du contenu si `categories/[slug].md` existe
    - [x] Données structurées `FAQPage` (JSON-LD) si FAQ présente
- [x] **Pages Statiques :**
    - [x] À Propos (`/a-propos/`) : Storytelling E-E-A-T
    - [x] Guide d'achat (`/guide-achat/`) : Contenu SEO
    - [x] Mentions Légales (`/mentions-legales/`) : Transparence affiliation
    - [x] 404 (`/404/`) : Custom page avec redirection vers l'accueil

## ⚙️ Phase 5 : Logique Métier & SEO Technique
- [x] Implémenter le système de catégories dynamiques :
    - [x] Extraire toutes les catégories uniques des produits
    - [x] Mapper les slugs de catégories aux fichiers de `src/content/categories/`
- [x] Générer le `sitemap-index.xml`
- [x] Configurer `robots.txt`
- [x] Vérifier l'absence de prix affiché (Stratégie Clic de curiosité)
- [x] Vérifier que tous les liens internes se terminent par `/`

## 📱 Phase 6 : UI/UX & Finitions
- [x] Optimisation de la ligne de flottaison (réduction des paddings header sur desktop)
- [x] Test du mode Sticky CTA mobile (position fixed, z-index)
- [x] Audit d'accessibilité (contraste des couleurs, balises alt sur les images Amazon)
- [x] Vérifier le rendu Typography (Tailwind) pour le contenu Markdown

## ✅ Phase 7 : Validation & Build
- [x] Exécuter `npm run build`
- [x] Vérifier les logs console pour la validité des slugs générés
- [x] Valider les données structurées avec l'outil de test Google (JSON-LD generated)
- [x] Vérifier la redirection 404 via le `.htaccess` (Configured)
