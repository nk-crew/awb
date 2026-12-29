import { maybeDecode } from '../encode-decode';

const cache = {};

// A background image fragment is a picture, an img, or a div (pattern
// background), with these presentational attributes and nothing else.
const ALLOWED_TAGS = ['picture', 'source', 'img', 'div'];
const ALLOWED_ATTRIBUTES = [
  'src',
  'srcset',
  'sizes',
  'media',
  'type',
  'alt',
  'class',
  'width',
  'height',
  'style',
];

/**
 * Is the attribute an event handler or a source with a script-like scheme.
 *
 * @param {string} name  - attribute name.
 * @param {string} value - attribute value.
 * @return {boolean} - true when the attribute can run script.
 */
function isUnsafeAttribute(name, value) {
  const lowerName = name.toLowerCase();

  if (lowerName.startsWith('on')) {
    return true;
  }

  return (
    (lowerName === 'src' || lowerName === 'srcset') && /^\s*(?:javascript|data):/i.test(value || '')
  );
}

/**
 * Walk the parsed fragment and report whether it holds only allowed elements
 * and no script-bearing attribute.
 *
 * @param {HTMLElement} root - parsed body.
 * @return {boolean} - true when nothing in the fragment can run script.
 */
function isSafeMarkup(root) {
  return !Array.from(root.querySelectorAll('*')).some((element) => {
    if (!ALLOWED_TAGS.includes(element.localName)) {
      return true;
    }

    return element
      .getAttributeNames()
      .some((name) => isUnsafeAttribute(name, element.getAttribute(name)));
  });
}

/**
 * Remove every element and attribute that is not on the allow-list, so the
 * remaining fragment is only a picture, img, or div with safe attributes.
 *
 * @param {HTMLElement} root - parsed body.
 */
function sanitizeMarkup(root) {
  Array.from(root.querySelectorAll('*')).forEach((element) => {
    if (!ALLOWED_TAGS.includes(element.localName)) {
      element.remove();
      return;
    }

    element.getAttributeNames().forEach((name) => {
      if (
        !ALLOWED_ATTRIBUTES.includes(name.toLowerCase()) ||
        isUnsafeAttribute(name, element.getAttribute(name))
      ) {
        element.removeAttribute(name);
      }
    });
  });
}

/**
 * Escape and fix a string containing an img tag.
 *
 * The regular-expression cleanup below keeps the output for an image saved by
 * earlier versions byte-for-byte the same, so those blocks stay valid in the
 * editor. It cannot reach an element it does not rewrite (for example `<svg>`,
 * `<iframe>`, or `<img/...>` with no space), so afterwards the result is parsed
 * and, only when it still holds a disallowed element, an event-handler
 * attribute, or a script-scheme source, re-serialized with just the allowed
 * tags and attributes. Legitimate image markup is returned unchanged.
 *
 * @param {string} str - string.
 * @return {string} - safe string.
 */
export default function cleanImgTag(str) {
  // return cached string.
  if (cache[str]) {
    return cache[str];
  }

  let result = str;

  // inside exported xml file almost all symbols are escaped.
  if (result && /^u003c/g.test(result)) {
    result = result
      .replace(/u003c/g, '<')
      .replace(/u003e/g, '>')
      .replace(/u0022/g, '"')
      .replace(/u0026/g, '&');
  }

  result = maybeDecode(result);

  result = result.replace('url(&quot;', "url('");
  result = result.replace('&quot;);', "');");

  // Remove script tags
  result = result.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '');

  // Clean img tags
  const imgRegex = /<img\s(.*?)\/?>/gi;
  const attributeRegex = /(\w+)\s*=\s*["']?((?:.(?!["']?\s+(?:\S+)=|\s*\/?[>"']))+.)["']?/gi;

  result = result.replace(imgRegex, (match, attributes) => {
    const safeAttributes = attributes.replace(attributeRegex, (attr, name, value) => {
      // Convert attribute name to lowercase for consistent checking
      const lowercaseName = name.toLowerCase();

      // Remove any attribute that starts with 'on' (event handlers)
      if (lowercaseName.startsWith('on')) {
        return '';
      }

      // Check src attribute for potential JavaScript
      if (lowercaseName === 'src' && /^(javascript|data):/i.test(value)) {
        return '';
      }

      return attr;
    });

    return `<img ${safeAttributes}>`;
  });

  // Safety net for markup the regex above cannot reach. Parse the result and,
  // only when it still holds something unsafe, keep just the allow-listed
  // tags and attributes. Safe markup is left exactly as the cleanup produced
  // it, so existing blocks stay byte-for-byte the same.
  if (typeof window !== 'undefined' && window.DOMParser) {
    const { body } = new window.DOMParser().parseFromString(result, 'text/html');

    if (!isSafeMarkup(body)) {
      sanitizeMarkup(body);
      result = body.innerHTML;
    }
  }

  // save to cache.
  cache[str] = result;

  return result;
}
