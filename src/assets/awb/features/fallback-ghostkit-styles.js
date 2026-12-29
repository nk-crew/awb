import { on } from '../utils/events';

/**
 * Custom styles fallback if GhostKit plugin is not installed.
 */
let $style = false;
let customStyles = '';

// The `data-ghostkit-styles` attribute only ever held margin and padding for
// the block (see the migration in the editor), so the fallback applies only
// those declarations. Any other property, selector-only rule, or at-rule such
// as `@import` is dropped.
const SPACING_PROPERTY = /^(?:margin|padding)(?:-(?:top|right|bottom|left))?$/;

const CSS_STYLE_RULE = 1;
const CSS_MEDIA_RULE = 4;

/**
 * Keep only the margin and padding declarations of a style rule.
 *
 * Read the declarations from `cssText` rather than the indexed property list,
 * so a shorthand with a CSS variable (`margin: var(--gap)`) keeps its value
 * instead of expanding to empty longhands.
 *
 * @param {CSSStyleDeclaration} style - declaration block.
 * @return {string} - the kept declarations, or an empty string.
 */
function keepSpacing(style) {
  let result = '';

  (style.cssText || '').split(';').forEach((declaration) => {
    const separator = declaration.indexOf(':');

    if (separator === -1) {
      return;
    }

    const prop = declaration.slice(0, separator).trim().toLowerCase();
    const value = declaration.slice(separator + 1).trim();

    // Margin and padding values are lengths; never a url() or expression().
    if (prop && value && SPACING_PROPERTY.test(prop) && !/url\(|expression\(/i.test(value)) {
      result += `${prop}: ${value}; `;
    }
  });

  return result.trim();
}

/**
 * Rebuild a CSS string with only spacing rules, including inside media queries.
 *
 * @param {CSSRuleList} rules - parsed rules.
 * @return {string} - safe CSS.
 */
function keepSpacingRules(rules) {
  let result = '';

  Array.from(rules).forEach((rule) => {
    if (rule.type === CSS_STYLE_RULE && rule.style) {
      const declarations = keepSpacing(rule.style);

      if (declarations) {
        result += `${rule.selectorText} { ${declarations} } `;
      }
    } else if (rule.type === CSS_MEDIA_RULE) {
      const inner = keepSpacingRules(rule.cssRules);

      if (inner) {
        result += `@media ${rule.media.mediaText} { ${inner}} `;
      }
    }
    // Every other rule type (import, font-face, keyframes, supports, ...) is dropped.
  });

  return result;
}

/**
 * Parse the saved styles in an inert document and keep only spacing rules.
 *
 * @param {string} styles - saved `data-ghostkit-styles` value.
 * @return {string} - safe CSS.
 */
function sanitizeGhostkitStyles(styles) {
  if (typeof document === 'undefined' || !document.implementation) {
    return '';
  }

  const doc = document.implementation.createHTMLDocument('');
  const styleEl = doc.createElement('style');
  styleEl.textContent = styles;
  doc.head.appendChild(styleEl);

  if (!styleEl.sheet) {
    return '';
  }

  return keepSpacingRules(styleEl.sheet.cssRules);
}

function prepareFallback($el) {
  const styles = $el.parentNode && $el.parentNode.getAttribute('data-ghostkit-styles');

  if (!styles) {
    return;
  }

  const safeStyles = sanitizeGhostkitStyles(styles);

  $el.parentNode.removeAttribute('data-ghostkit-styles');

  if (!safeStyles) {
    return;
  }

  // Create style tag.
  if (!$style) {
    $style = document.createElement('style');
    $style.setAttribute('id', 'ghostkit-awb-custom-css-inline-css');

    document.head.appendChild($style);
  }

  // Add new custom styles.
  customStyles += safeStyles;

  $style.textContent = customStyles;
}

on('before-init', (e) => {
  if (!window.GHOSTKIT) {
    prepareFallback(e.target);
  }
});
