import { slugify } from './slugify';

export interface RankableProduct {
  id: string;
  data: {
    titre: string;
    marque?: string;
    categories?: string[];
    en_stock?: boolean;
    satisfaction_globale?: {
      note_moyenne?: number | null;
      total_avis?: number | null;
    } | null;
  };
}

const NON_BIKE_CATEGORIES = new Set([
  'batterie-pour-velos-electrique',
  'roues-electrique-pour-velo',
  'sacoche-pour-velo-electrique',
]);

const DRAISIENNE_CATEGORIES = new Set([
  'velo-electrique-sans-pedale',
]);

const NON_BIKE_TITLE_REGEX =
  /\b(batterie|kit\s+de\s+conversion|kit\s+conversion|sacoche|bo[îi]tier|chargeur|porte-bagages?|roue\s+[ée]lectrique)\b/i;

const DRAISIENNE_TITLE_REGEX = /\bdraisienne\b/i;

/**
 * Détermine si un produit est un vélo électrique (et non une batterie, kit de conversion ou accessoire).
 */
export function isBikeProduct<T extends RankableProduct>(
  product: T,
  options: { includeDraisiennes?: boolean } = {}
): boolean {
  const { includeDraisiennes = false } = options;
  const cats = (product.data.categories || []).map((c) => slugify(c));
  const title = product.data.titre || '';

  if (cats.some((c) => NON_BIKE_CATEGORIES.has(c))) {
    return false;
  }
  if (NON_BIKE_TITLE_REGEX.test(title)) {
    return false;
  }

  if (!includeDraisiennes) {
    const isOnlyDraisienne = cats.length > 0 && cats.every((c) => DRAISIENNE_CATEGORIES.has(c));
    if (isOnlyDraisienne || DRAISIENNE_TITLE_REGEX.test(title)) {
      return false;
    }
  }

  return true;
}

/**
 * Retourne la note moyenne valide (entre 0 et 5) ou null si absente.
 */
export function getProductRating<T extends RankableProduct>(product: T): number | null {
  const note = product.data.satisfaction_globale?.note_moyenne;
  if (typeof note === 'number' && Number.isFinite(note) && note > 0 && note <= 5) {
    return note;
  }
  return null;
}

/**
 * Retourne le nombre d'avis clients (0 si absent).
 */
export function getProductReviewCount<T extends RankableProduct>(product: T): number {
  const count = product.data.satisfaction_globale?.total_avis;
  if (typeof count === 'number' && Number.isFinite(count) && count > 0) {
    return count;
  }
  return 0;
}

/**
 * Score de qualité bayésien centré sur la note Amazon réelle.
 * Empêche un produit avec 1 seul avis à 5/5 de battre un modèle à 4.6/5 sur 30 avis,
 * tout en garantissant qu'un modèle < 4.0 ne bat jamais un modèle >= 4.0.
 */
export function computeQualityScore<T extends RankableProduct>(product: T): number {
  const rating = getProductRating(product);
  if (rating === null) return 0;

  const reviews = getProductReviewCount(product);
  const priorMean = 4.0;
  const confidenceWeight = 5;

  return (reviews * rating + confidenceWeight * priorMean) / (reviews + confidenceWeight);
}

function stockRank(enStock: boolean | undefined): number {
  if (enStock === true) return 2;
  if (enStock === undefined) return 1;
  return 0;
}

/**
 * Trie une liste de produits : en stock d'abord, puis meilleur score qualité, note brute, volume d'avis.
 */
export function sortProductsByQuality<T extends RankableProduct>(products: T[]): T[] {
  return [...products].sort((a, b) => {
    const stockDiff = stockRank(b.data.en_stock) - stockRank(a.data.en_stock);
    if (stockDiff !== 0) return stockDiff;

    const scoreDiff = computeQualityScore(b) - computeQualityScore(a);
    if (Math.abs(scoreDiff) > 1e-6) return scoreDiff;

    const ratingDiff = (getProductRating(b) ?? 0) - (getProductRating(a) ?? 0);
    if (Math.abs(ratingDiff) > 1e-6) return ratingDiff;

    return getProductReviewCount(b) - getProductReviewCount(a);
  });
}

export interface SelectTopOptions {
  limit?: number;
  onlyBikes?: boolean;
  includeDraisiennes?: boolean;
  onlyInStock?: boolean;
  minRating?: number;
}

/**
 * Sélectionne les meilleurs produits pour un Top (accueil ou catégorie) :
 * 1. Priorité absolue : en stock ET note >= minRating.
 * 2. Repli 1 (si aucun résultat) : en stock (toutes notes, meilleures d'abord).
 * 3. Repli 2 (si aucun produit en stock dans la catégorie) : note >= minRating.
 * 4. Repli ultime : meilleurs produits disponibles dans la liste.
 */
export function selectTopProducts<T extends RankableProduct>(
  products: T[],
  options: SelectTopOptions = {}
): T[] {
  const {
    limit = 3,
    onlyBikes = false,
    includeDraisiennes = false,
    onlyInStock = true,
    minRating = 4.0,
  } = options;

  const basePool = onlyBikes
    ? products.filter((p) => isBikeProduct(p, { includeDraisiennes }))
    : [...products];

  if (basePool.length === 0) return [];

  const inStockPool = onlyInStock
    ? basePool.filter((p) => p.data.en_stock === true)
    : basePool;

  // Tier 1 : en stock + note strictement supérieure à minRating (ex: > 4.0)
  const tier1 = sortProductsByQuality(
    inStockPool.filter((p) => {
      const r = getProductRating(p);
      return r !== null && r > minRating;
    })
  );
  if (tier1.length > 0) {
    return tier1.slice(0, limit);
  }

  // Repli 1 : en stock (même si note <= minRating ou absente)
  if (inStockPool.length > 0) {
    return sortProductsByQuality(inStockPool).slice(0, limit);
  }

  // Repli 2 : note > minRating (si toute la catégorie est temporairement hors stock)
  const ratedPool = sortProductsByQuality(
    basePool.filter((p) => {
      const r = getProductRating(p);
      return r !== null && r > minRating;
    })
  );
  if (ratedPool.length > 0) {
    return ratedPool.slice(0, limit);
  }

  // Repli ultime
  return sortProductsByQuality(basePool).slice(0, limit);
}

/**
 * Trouve la meilleure alternative en stock et notée > 4.0 dans la même catégorie
 * (utilisé pour rediriger les boutons d'achat des fiches produits indisponibles).
 */
export function findBestAlternative<T extends RankableProduct>(
  product: T,
  allProducts: T[]
): T | null {
  const productCats = new Set((product.data.categories || []).map((c) => slugify(c)));
  const sameCatOthers = allProducts.filter(
    (p) =>
      p.id !== product.id &&
      (p.data.categories || []).some((c) => productCats.has(slugify(c)))
  );

  const sameCatBest = selectTopProducts(sameCatOthers, {
    limit: 1,
    onlyBikes: false,
    onlyInStock: true,
    minRating: 4.0,
  });
  if (sameCatBest.length > 0 && sameCatBest[0].data.en_stock === true) {
    return sameCatBest[0];
  }

  // Repli sur le meilleur vélo/produit global en stock
  const globalOthers = allProducts.filter((p) => p.id !== product.id);
  const globalBest = selectTopProducts(globalOthers, {
    limit: 1,
    onlyBikes: isBikeProduct(product, { includeDraisiennes: true }),
    onlyInStock: true,
    minRating: 4.0,
  });
  return globalBest[0] || null;
}
