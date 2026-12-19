export interface SiteConfig {
  siteName: string;
  siteDomain: string;
  tagline: string;
  description: string;
  contactEmail: string;
  // Métadonnées SEO prioritaires (optimisation mot-clé "Meilleur", sans branding)
  primaryKeyword?: string;
  homeSeoTitle?: string;
  homeH1?: string;
  homeTagline?: string;
  homeDescription?: string;
  affiliate: {
    amazonTag: string;
    disclaimer: string;
  };
  theme: {
    primaryColor: string;
    primaryHoverColor: string;
    accentColor: string;
  };
  features?: {
    objectiveRatings?: boolean;
  };
}

const defaultDomain = "https://boulevardduvelo.fr";
const envDomain = typeof process !== 'undefined' ? process.env?.SITE_URL : undefined;
const resolvedDomain = (envDomain ? (envDomain.startsWith('http') ? envDomain : `https://${envDomain}`) : defaultDomain).replace(/\/$/, '');
const resolvedHost = resolvedDomain.replace(/^https?:\/\//, '');

export const siteConfig: SiteConfig = {
  siteName: "Boulevard du Vélo",
  siteDomain: resolvedDomain,
  tagline: "Guide d'achat indépendant, tests vérifiés et comparatifs de vélos électriques",
  description: "Comparez les meilleurs vélos électriques urbains, VTTAE tout suspendus, modèles pliants, batteries et kits de conversion. Tests vérifiés et guides indépendants.",
  contactEmail: `contact@${resolvedHost}`,
  primaryKeyword: "Meilleur vélo électrique femme",
  homeSeoTitle: "Meilleur vélo électrique femme : Comparatif, Tests & Guide d'Achat",
  homeH1: "Meilleur vélo électrique femme",
  homeTagline: "Comparatif indépendant, tests vérifiés et sélection des modèles à cadre bas",
  homeDescription: "Découvrez notre comparatif des meilleurs vélos électriques pour femme : tests vérifiés, sélection en stock (cadre bas, urbain, VTC) et guide d'achat complet.",
  affiliate: {
    amazonTag: "amazonwp0b-21",
    disclaimer: "En tant que Partenaire Amazon, Boulevard du Vélo réalise un bénéfice sur les achats remplissant les conditions requises."
  },
  theme: {
    primaryColor: "#0f766e",
    primaryHoverColor: "#115e59",
    accentColor: "#f59e0b"
  },
  features: {
    objectiveRatings: true
  }
};
