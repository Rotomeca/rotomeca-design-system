import { reducedMotion } from './motion';

/** Minuteries de frappe en cours, par élément cible (évite les frappes concurrentes). */
const TYPING = new WeakMap<Element, ReturnType<typeof setInterval>>();

/**
 * Lit l'intensité d'un effet d'ambiance sur un élément.
 *
 * @param el - Élément dont on lit la valeur calculée.
 * @param name - Nom du token (ex. `--ds-fx-type`).
 * @returns La valeur numérique (0 hors ambiance Programmation).
 */
export function fxLevel(el: Element, name: string): number {
  return parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;
}

/**
 * Écrit un texte dans un élément, lettre par lettre si `--ds-fx-type` est actif.
 *
 * @remarks
 * Le texte complet reste lisible d'un bloc par les lecteurs d'écran (span `sr-typed`) ;
 * la frappe visible est masquée (`aria-hidden`). Sans effet ou en mouvement réduit,
 * le texte est écrit directement.
 *
 * @param el - Élément cible.
 * @param text - Texte à afficher.
 * @param host - Élément dont on lit `--ds-fx-type` (par défaut `el`).
 */
export function typeText(el: Element, text: string, host?: Element): void {
  clearInterval(TYPING.get(el));
  if (!text || reducedMotion() || fxLevel(host ?? el, '--ds-fx-type') <= 0) {
    el.textContent = text;
    return;
  }
  const sr = document.createElement('span');
  sr.className = 'sr-typed';
  sr.textContent = text;
  const vis = document.createElement('span');
  vis.setAttribute('aria-hidden', 'true');
  el.replaceChildren(sr, vis);
  let i = 0;
  const step = Math.max(12, Math.min(40, 700 / text.length));
  TYPING.set(
    el,
    setInterval(() => {
      i++;
      vis.textContent = text.slice(0, i);
      if (i >= text.length) {
        clearInterval(TYPING.get(el));
        el.textContent = text;
      }
    }, step),
  );
}
