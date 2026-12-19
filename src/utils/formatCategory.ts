/**
 * Formate algorithmiquement un slug de catégorie en libellé français propre sans tirets.
 * Exemples :
 * - "convertisseur-12v-220v-pur-sinus" -> "Convertisseur 12V 220V Pur Sinus"
 * - "poste-a-souder-mig-mag" -> "Poste A Souder MIG MAG"
 * - "decoupeur-plasma-cnc" -> "Decoupeur Plasma CNC"
 */
export function formatCategoryLabel(slug: string): string {
  if (!slug) return '';
  return slug
    .split('-')
    .map(word => {
      // Unités et termes techniques à mettre en majuscules
      if (/^\d+(v|w|va|a|mm|ah|cm|cc|cv)$/i.test(word) || /^(mig|mag|tig|mma|obd|obd2|usb|led|lcd|ip\d+|dj|cnc|hf|stihl|al|ko|vito|ruris|fuxtec)$/i.test(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ')
    .replace(/\bCamping Car\b/gi, 'Camping-Car')
    .replace(/\bSous Marin\b/gi, 'Sous-Marin')
    .replace(/\b2 En 1\b/gi, '2-en-1')
    .replace(/\b3 En 1\b/gi, '3-en-1')
    .replace(/\bEmousseurs?\b/gi, m => m.toLowerCase().endsWith('s') ? 'Émousseurs' : 'Émousseur')
    .replace(/\bAutotractes?\b/gi, m => m.toLowerCase().endsWith('s') ? 'Autotractés' : 'Autotracté')
    .replace(/\bVelo\b/g, 'Vélo')
    .replace(/\bElectrique\b/g, 'Électrique');
}

export const HOME_CATEGORY_SLUG = 'velo-electrique-pour-femme';

export function getCategoryUrl(slug: string): string {
  return slug === HOME_CATEGORY_SLUG ? '/' : `/comparatifs/${slug}/`;
}
