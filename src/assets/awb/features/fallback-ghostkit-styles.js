import { on } from '../utils/events';

/**
 * Custom styles fallback if GhostKit plugin is not installed.
 */
let $style = false;

// The fallback covers the block spacings only. A shorthand goes before its
// sides, so a side set on its own wins, and `margin: var(--gap)`, which has no
// readable sides, keeps its value.
const SPACING_PROPERTIES = ['margin', 'padding'].flatMap((name) => [
  name,
  `${name}-top`,
  `${name}-right`,
  `${name}-bottom`,
  `${name}-left`,
]);

/**
 * Copy spacings from parsed rules, including rules inside media queries.
 *
 * @param {CSSRuleList} rules - parsed rules.
 * @param {CSSStyleSheet|CSSMediaRule} target - where to add the copies.
 */
function copySpacings(rules, target) {
  Array.from(rules).forEach((rule) => {
    const index = target.cssRules.length;

    if (rule.type === window.CSSRule.MEDIA_RULE) {
      target.insertRule(`@media ${rule.media.mediaText} {}`, index);
      copySpacings(rule.cssRules, target.cssRules[index]);
    } else if (rule.type === window.CSSRule.STYLE_RULE) {
      target.insertRule(`${rule.selectorText} {}`, index);

      SPACING_PROPERTIES.forEach((name) => {
        const value = rule.style.getPropertyValue(name);

        // An empty value would remove a side that the shorthand has set.
        if (value) {
          target.cssRules[index].style.setProperty(
            name,
            value,
            rule.style.getPropertyPriority(name)
          );
        }
      });
    }
  });
}

function prepareFallback($el) {
  const styles = $el.parentNode && $el.parentNode.getAttribute('data-ghostkit-styles');

  if (!styles) {
    return;
  }

  // Create style tag.
  if (!$style) {
    $style = document.createElement('style');
    $style.setAttribute('id', 'ghostkit-awb-custom-css-inline-css');

    document.head.appendChild($style);
  }

  $el.parentNode.removeAttribute('data-ghostkit-styles');

  // Parse in a separate document, where the styles do not apply.
  const $parsed = document.implementation.createHTMLDocument('').createElement('style');
  $parsed.textContent = styles;
  $parsed.ownerDocument.head.appendChild($parsed);

  copySpacings($parsed.sheet.cssRules, $style.sheet);
}

on('before-init', (e) => {
  if (!window.GHOSTKIT) {
    prepareFallback(e.target);
  }
});
