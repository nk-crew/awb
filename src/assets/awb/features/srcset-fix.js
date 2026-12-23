import { debounce } from 'throttle-debounce';

import { on } from '../utils/events';

/**
 * Check if the browser already chose a file that is large enough.
 *
 * @param {HTMLImageElement} $img  - image.
 * @param {number}           width - displayed width in CSS pixels.
 * @return {boolean} - is the file large enough.
 */
function hasLargeEnoughFile($img, width) {
  // The file failed to load, another one may work.
  if ($img.complete && !$img.naturalWidth) {
    return false;
  }

  return $img.srcset.split(', ').some((candidate) => {
    const [url, descriptor] = candidate.trim().split(/\s+/);

    return (
      url === $img.currentSrc && parseInt(descriptor, 10) >= width * (window.devicePixelRatio || 1)
    );
  });
}

/**
 * Srcset fix with object-fit: cover.
 *
 * Reasons:
 *   https://wordpress.org/support/topic/awb-full-image-on-mobile-blurry/
 *   https://wordpress.org/support/topic/supplement-to-awb-full-image-on-mobile-blurry/
 */
function srcsetFix($images) {
  if (!$images || !$images.length) {
    $images = document.querySelectorAll('.nk-awb .nk-awb-inner img');
  }

  if (!$images || !$images.length) {
    return;
  }

  const changes = [];

  $images.forEach(($img) => {
    const CSS = window.getComputedStyle($img, null);

    if (CSS && CSS.objectFit && CSS.objectFit === 'cover') {
      const imgHeight = parseInt($img.getAttribute('height'), 10);
      const imgWidth = parseInt($img.getAttribute('width'), 10);

      if (imgHeight) {
        let calculatedWidth = $img.clientWidth;

        if (imgWidth / imgHeight > $img.clientWidth / $img.clientHeight) {
          calculatedWidth = parseInt(($img.clientHeight * imgWidth) / imgHeight, 10);
        }

        // Make changes only if a larger file is needed to prevent loading the image twice.
        if (
          $img.getAttribute('sizes') !== `${calculatedWidth}px` &&
          !hasLargeEnoughFile($img, calculatedWidth)
        ) {
          changes.push({ $img, sizes: `${calculatedWidth}px` });
        }
      }
    }
  });

  // Write after measuring every image, because a read after each write makes the browser redo the layout.
  changes.forEach(({ $img, sizes }) => {
    $img.setAttribute('sizes', sizes);

    // Support for some popular Lazy Loading attributes.
    if ($img.getAttribute('data-sizes')) {
      $img.setAttribute('data-sizes', sizes);
    }
    if ($img.getAttribute('data-lazy-sizes')) {
      $img.setAttribute('data-lazy-sizes', sizes);
    }
  });
}

const debouncedSrcsetFix = debounce(500, srcsetFix);

// init.
on('before-init', (e) => {
  const $images = e.target.querySelectorAll('.nk-awb-inner img');

  srcsetFix($images);
});

window.addEventListener('resize', debouncedSrcsetFix, { passive: true });
window.addEventListener('orientationchange', debouncedSrcsetFix, { passive: true });
window.addEventListener('load', debouncedSrcsetFix, { passive: true });
