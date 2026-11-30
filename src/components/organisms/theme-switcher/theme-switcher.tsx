import { Define } from '../../../core/scripts/decorators';
import { TAG_THEME_SWITCHER } from '../../../core/scripts/utils/tags';
import { RotomecaSegmentedControl } from '../../atoms/segmented-control/segmented-control';
import { BaseElementInternal } from '../../base/BaseElementInternal';
import {
  applyTheme,
  currentTheme,
  hasThemeSetting,
  setTheme,
  storedTheme,
  THEME_SYNC_EVENT,
  type ThemeAmbiance,
  type ThemeMode,
} from './theme';
import style from './theme-switcher.less';

export { RotomecaThemeSwitcher };

const TEMPLATE = (
  <div class="wrap" part="wrap" role="group" id="wrap">
    <div class="group" id="g-amb">
      <span class="lbl" aria-hidden="true">
        Ambiance
      </span>
      <RotomecaSegmentedControl id="amb" part="ambiance">
        <option value="automne" data-icon="leaf">
          Automne
        </option>
        <option value="programmation" data-icon="code">
          Programmation
        </option>
      </RotomecaSegmentedControl>
    </div>
    <div class="group" id="g-mode">
      <span class="lbl" aria-hidden="true">
        Mode
      </span>
      <RotomecaSegmentedControl id="mode" part="mode">
        <option value="light" data-icon="sun">
          Clair
        </option>
        <option value="dark" data-icon="moon">
          Sombre
        </option>
        <option value="system" data-icon="monitor">
          Système
        </option>
      </RotomecaSegmentedControl>
    </div>
  </div>
);

/**
 * Paramètres d'affichage : deux réglages lisibles et indépendants — **Ambiance** (Automne /
 * Programmation) et **Mode** (Clair / Sombre / Système) — appliqués à `<html data-theme>` et
 * mémorisés dans ce navigateur. Organisme bâti sur deux `rds-segmented-control`.
 *
 * @remarks
 * | Ambiance \ Mode | Clair | Sombre |
 * | --- | --- | --- |
 * | Automne | `light` | `dark` (Sous-bois) |
 * | Programmation | `code` | `code-dark` |
 *
 * En mode Système, le thème suit `prefers-color-scheme` en direct. API globale : {@link setTheme}.
 * Tous les sélecteurs de la page restent synchronisés.
 *
 * | Attribut | Valeurs | Rôle |
 * | --- | --- | --- |
 * | `label` | texte (défaut « Paramètres d'affichage ») | Nom accessible du groupe. |
 * | `layout` | `stacked` | Les deux réglages l'un sous l'autre, pleine largeur. |
 * | `full` | booléen | Occupe toute la largeur. |
 * | `icon-only` | booléen | Mode en icônes seules. |
 * | `hide-labels` | booléen | Masque les libellés visibles « Ambiance » / « Mode ». |
 * | `hide-ambiance` · `hide-mode` | booléen | N'affiche qu'un des deux réglages. |
 * | `size` | `lg` | Segments plus grands. |
 * | `default` | `light` · `dark` · `system` (défaut) | Mode sans préférence enregistrée. |
 * | `default-ambiance` | `automne` (défaut) · `programmation` | Ambiance sans préférence enregistrée. |
 * | `no-apply` | booléen | N'applique rien tant que l'utilisateur n'a pas choisi. |
 *
 * @csspart wrap - Le conteneur des deux réglages.
 * @csspart ambiance - Le contrôle d'ambiance.
 * @csspart mode - Le contrôle de mode.
 * @fires rds-theme:change - Réglage choisi ; `detail: { ambiance, mode, theme }`.
 *
 * @example
 * ```html
 * <rds-theme-switcher></rds-theme-switcher>
 * <rds-theme-switcher icon-only hide-labels></rds-theme-switcher>
 * ```
 */
@Define({ tag: TAG_THEME_SWITCHER, template: TEMPLATE, styles: style })
class RotomecaThemeSwitcher extends BaseElementInternal {
  static observedAttributes: string[] = [
    'label',
    'icon-only',
    'size',
    'layout',
    'full',
    'hide-labels',
    'hide-ambiance',
    'hide-mode',
  ];

  protected onConnect(): void {
    // Sans réglage existant, les attributs `default` / `default-ambiance` fixent les valeurs de départ.
    const initial = hasThemeSetting()
      ? currentTheme()
      : {
          ambiance: this.#_ambiance(this.getAttribute('default-ambiance')) ?? 'automne',
          mode: this.#_mode(this.getAttribute('default')) ?? 'system',
        };
    if (!this.hasAttribute('no-apply') || storedTheme()) {
      applyTheme(initial.ambiance, initial.mode);
    }
    this.#_sync(initial.ambiance, initial.mode);

    const onChange = (): void => {
      const next = {
        ambiance: this.require<RotomecaSegmentedControl>('#amb').value as ThemeAmbiance,
        mode: this.require<RotomecaSegmentedControl>('#mode').value as ThemeMode,
      };
      const theme = setTheme(next);
      this.emit('rds-theme:change', { ...next, theme });
    };
    const { resources } = this;
    resources.listen(this.require('#amb'), 'rds-segmented-control:change', onChange);
    resources.listen(this.require('#mode'), 'rds-segmented-control:change', onChange);
    // Un autre sélecteur (ou `setTheme`) a changé le réglage : on se resynchronise.
    resources.listen(window, THEME_SYNC_EVENT, () => {
      const { ambiance, mode } = currentTheme();
      this.#_sync(ambiance, mode);
    });
  }

  protected update(): void {
    this.require('#wrap').setAttribute(
      'aria-label',
      this.getAttribute('label') || "Paramètres d'affichage",
    );
    this.require('#amb').setAttribute('label', 'Ambiance');
    this.require('#mode').setAttribute('label', 'Mode');
    const iconOnly = this.hasAttribute('icon-only');
    this.require('#mode')
      .querySelectorAll('option')
      .forEach((option) => option.toggleAttribute('data-icon-only', iconOnly));
    const full = this.hasAttribute('full') || this.getAttribute('layout') === 'stacked';
    for (const id of ['#amb', '#mode']) {
      const control = this.require(id);
      if (this.hasAttribute('size')) control.setAttribute('size', this.getAttribute('size') ?? '');
      else control.removeAttribute('size');
      control.toggleAttribute('full', full);
    }
  }

  /** Aligne les deux contrôles sur un réglage. */
  #_sync(ambiance: ThemeAmbiance, mode: ThemeMode): void {
    this.require<RotomecaSegmentedControl>('#amb').value = ambiance;
    this.require<RotomecaSegmentedControl>('#mode').value = mode;
  }

  #_mode(value: string | null): ThemeMode | null {
    return value === 'light' || value === 'dark' || value === 'system' ? value : null;
  }

  #_ambiance(value: string | null): ThemeAmbiance | null {
    return value === 'automne' || value === 'programmation' ? value : null;
  }
}
