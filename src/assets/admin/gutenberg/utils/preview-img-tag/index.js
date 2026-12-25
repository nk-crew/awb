import cleanImgTag from '../clean-img-tag';

// A pattern background is a div with a background image.
const TAGS = ['picture', 'source', 'img', 'div'];
const ATTRIBUTES = [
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
 * Get the image of a saved tag for the editor preview: the picture, img or div and nothing else around it.
 *
 * @param {string} str - saved image tag.
 * @return {string} - image tag, empty when there is none.
 */
export default function previewImgTag(str) {
  const { body } = new window.DOMParser().parseFromString(cleanImgTag(str), 'text/html');
  const image = body.querySelector('picture, img, div');

  if (!image) {
    return '';
  }

  [image, ...image.querySelectorAll('*')].forEach((element) => {
    if (!TAGS.includes(element.localName)) {
      element.remove();
      return;
    }

    element.getAttributeNames().forEach((name) => {
      if (!ATTRIBUTES.includes(name)) {
        element.removeAttribute(name);
      }
    });
  });

  return image.outerHTML;
}
