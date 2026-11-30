export { applyTheme, currentTheme, hasThemeSetting, setTheme, storedTheme, THEME_SYNC_EVENT };
export type { ThemeAmbiance, ThemeMode, ThemeSelection, ResolvedTheme };

/** Ambiance visuelle : « Automne » (marron, cuivre) ou « Programmation » (bleu d'éditeur de code). */
type ThemeAmbiance = 'automne' | 'programmation';

/** Mode choisi par l'utilisateur. */
type ThemeMode = 'light' | 'dark' | 'system';

/** Thème effectivement appliqué à `<html data-theme>`. */
type ResolvedTheme = 'light' | 'dark' | 'code' | 'code-dark';

/** Réglage complet : ambiance + mode. */
interface ThemeSelection {
  ambiance: ThemeAmbiance;
  mode: ThemeMode;
}

/** Événement émis sur `window` après chaque `setTheme`, pour resynchroniser les sélecteurs. */
const THEME_SYNC_EVENT = 'rds-theme:sync';

const THEME_KEY = 'rds-theme';
const AMBIANCE_KEY = 'rds-ambiance';
const DARK_QUERY = '(prefers-color-scheme: dark)';

/** Ambiances → identifiants de thème pour les modes clair et sombre. */
const AMBIANCES: Record<ThemeAmbiance, { light: ResolvedTheme; dark: ResolvedTheme }> = {
  automne: { light: 'light', dark: 'dark' },
  programmation: { light: 'code', dark: 'code-dark' },
};

let watching = false;

/** Lecture tolérante du stockage (indisponible en navigation privée, etc.). */
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function isAmbiance(value: unknown): value is ThemeAmbiance {
  return value === 'automne' || value === 'programmation';
}

function isMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

/** Suit `prefers-color-scheme` tant que le mode est `system` (abonnement posé une seule fois). */
function watchSystem(): void {
  if (watching) return;
  watching = true;
  window.matchMedia(DARK_QUERY).addEventListener('change', () => {
    const { ambiance, mode } = currentTheme();
    if (mode === 'system' && document.documentElement.dataset.themeMode) applyTheme(ambiance, mode);
  });
}

/**
 * Indique si un réglage existe déjà (posé sur `<html>`, mémorisé, ou `data-theme` écrit par la page).
 *
 * @returns `true` si le réglage courant ne vient pas des valeurs par défaut.
 */
function hasThemeSetting(): boolean {
  const html = document.documentElement;
  return !!(
    html.dataset.themeMode ||
    html.dataset.ambiance ||
    html.hasAttribute('data-theme') ||
    read(THEME_KEY) ||
    read(AMBIANCE_KEY)
  );
}

/**
 * Ambiance et mode courants : valeurs posées sur `<html>`, sinon réglage mémorisé, sinon déduits
 * du `data-theme` écrit par la page.
 *
 * @returns Le réglage courant (Automne + Système par défaut).
 */
function currentTheme(): ThemeSelection {
  const html = document.documentElement;
  const attr = html.getAttribute('data-theme');
  const ambiance = html.dataset.ambiance ?? read(AMBIANCE_KEY);
  const mode = html.dataset.themeMode ?? read(THEME_KEY);
  return {
    ambiance: isAmbiance(ambiance)
      ? ambiance
      : attr?.startsWith('code')
        ? 'programmation'
        : 'automne',
    mode: isMode(mode) ? mode : attr ? (attr.endsWith('dark') ? 'dark' : 'light') : 'system',
  };
}

/**
 * Applique un thème à `<html>` (`data-theme`, `data-ambiance`, `data-theme-mode`) sans le mémoriser.
 *
 * @param ambiance - `automne` ou `programmation`.
 * @param mode - `light`, `dark` ou `system` (suit la préférence du système, en direct).
 * @returns Le thème effectivement appliqué.
 */
function applyTheme(ambiance: ThemeAmbiance, mode: ThemeMode): ResolvedTheme {
  watchSystem();
  const dark = mode === 'system' ? window.matchMedia(DARK_QUERY).matches : mode === 'dark';
  const theme = AMBIANCES[ambiance][dark ? 'dark' : 'light'];
  const html = document.documentElement;
  html.setAttribute('data-theme', theme);
  html.dataset.ambiance = ambiance;
  html.dataset.themeMode = mode;
  return theme;
}

/**
 * Change l'ambiance et / ou le mode, et les mémorise pour ce navigateur.
 *
 * @example
 * ```ts
 * setTheme('dark'); // mode seul
 * setTheme('programmation'); // ambiance seule
 * setTheme({ ambiance: 'programmation', mode: 'system' });
 * ```
 *
 * @param value - Un mode, une ambiance, ou un réglage partiel `{ ambiance?, mode? }`.
 * @returns Le thème effectivement appliqué (`light`, `dark`, `code` ou `code-dark`).
 */
function setTheme(value: ThemeMode | ThemeAmbiance | Partial<ThemeSelection>): ResolvedTheme {
  const next = currentTheme();
  if (typeof value === 'string') {
    if (isAmbiance(value)) next.ambiance = value;
    else if (isMode(value)) next.mode = value;
  } else {
    if (isAmbiance(value.ambiance)) next.ambiance = value.ambiance;
    if (isMode(value.mode)) next.mode = value.mode;
  }
  try {
    localStorage.setItem(AMBIANCE_KEY, next.ambiance);
    localStorage.setItem(THEME_KEY, next.mode);
  } catch {
    // Stockage indisponible : le thème s'applique quand même, sans être mémorisé.
  }
  const theme = applyTheme(next.ambiance, next.mode);
  window.dispatchEvent(new Event(THEME_SYNC_EVENT));
  return theme;
}

/**
 * Lit le mode mémorisé.
 *
 * @returns Le mode enregistré, ou `null` si aucun.
 */
function storedTheme(): ThemeMode | null {
  const value = read(THEME_KEY);
  return isMode(value) ? value : null;
}
