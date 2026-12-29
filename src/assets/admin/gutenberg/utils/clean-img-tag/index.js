import { maybeDecode } from '../encode-decode';

const cache = {};

// A background image is a picture, an img, or a div (pattern background).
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
 * Keep only a complete image fragment.
 *
 * Markup that is already one is returned as is, not re-serialized, because the
 * editor compares it with the saved post byte for byte.
 *
 * @param {string} str - image markup.
 * @return {string} - image markup.
 */
function keepImageMarkup(str) {
  // Parse it inside a div, as it is saved. The text before the div keeps the
  // body in place, and the hr after it shows that the markup ended by itself.
  const { documentElement, body } = new window.DOMParser().parseFromString(
    `<!DOCTYPE html><body>.<div>${str}</div><hr>`,
    'text/html'
  );
  const wrapper = body.firstElementChild;
  const elements = Array.from(wrapper.querySelectorAll('*'));

  const isImageMarkup =
    !documentElement.hasAttributes() &&
    !body.hasAttributes() &&
    body.children.length === 2 &&
    body.lastElementChild.localName === 'hr' &&
    elements.every(
      (element) =>
        ALLOWED_TAGS.includes(element.localName) &&
        !element.getAttributeNames().some((name) => name.startsWith('on'))
    );

  if (isImageMarkup) {
    return str;
  }

  elements.forEach((element) => {
    if (!ALLOWED_TAGS.includes(element.localName)) {
      element.remove();
      return;
    }

    element.getAttributeNames().forEach((name) => {
      if (!ALLOWED_ATTRIBUTES.includes(name)) {
        element.removeAttribute(name);
      }
    });
  });

  return wrapper.innerHTML;
}

/**
 * Escape and fix string containing img tag.
 *
 * @param {string} str - string.
 * @return {string} - escaped string.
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

  result = keepImageMarkup(result);

  // save to cache.
  cache[str] = result;

  return result;
}
