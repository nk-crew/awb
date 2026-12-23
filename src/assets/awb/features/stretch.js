import { throttle } from 'throttle-debounce';

import { on } from '../utils/events';
import { getData } from '../utils/get-data';

const { settings } = getData();

// All AWB elements which needs to be stretched.
const $regular = [];
const $wpbColumns = [];
const $blocks = [];

function getRegularMargins($el) {
  const rect = $el.getBoundingClientRect();
  const { left, right } = rect;
  const newRight = window.innerWidth - right;
  const computedStyles = getComputedStyle($el);

  const ml = parseFloat(computedStyles['margin-left'] || 0);
  const mr = parseFloat(computedStyles['margin-right'] || 0);

  return {
    'margin-left': `${ml - left}px`,
    'margin-right': `${mr - newRight}px`,
  };
}

function getWPBColumnMargins($el) {
  const $row = $el.closest('.vc_row');
  const $col = $el.closest('.wpb_column');
  const rectAWB = $el.getBoundingClientRect();
  const rectRow = $row.getBoundingClientRect();
  const rectCol = $col.getBoundingClientRect();
  const computedStyles = getComputedStyle($el);
  const computedStylesRow = getComputedStyle($row);

  const leftAWB = rectAWB.left;
  const rightAWB = window.innerWidth - rectAWB.right;
  const leftRow = rectRow.left + (parseFloat(computedStylesRow['padding-left']) || 0);
  const rightRow =
    window.innerWidth - rectRow.right + (parseFloat(computedStylesRow['padding-right']) || 0);
  const leftCol = rectCol.left;
  const rightCol = window.innerWidth - rectCol.right;
  const css = {
    'margin-left': 0,
    'margin-right': 0,
  };

  // We need to round numbers because in some situations the same blocks have different offsets, for example
  // Row right is 68
  // Col right is 68.015625
  // I don't know why :(
  if (Math.round(leftRow) === Math.round(leftCol)) {
    const ml = parseFloat(computedStyles['margin-left'] || 0);
    css['margin-left'] = `${ml - leftAWB}px`;
  }

  if (Math.round(rightRow) === Math.round(rightCol)) {
    const mr = parseFloat(computedStyles['margin-right'] || 0);
    css['margin-right'] = `${mr - rightAWB}px`;
  }

  return css;
}

function getBlockMargins($el) {
  const rect = $el.getBoundingClientRect();
  const { left, bottom } = rect;
  const right = window.innerWidth - rect.right;
  const computedStyles = getComputedStyle($el);

  const ml = parseFloat(computedStyles['margin-left'] || 0);
  const mr = parseFloat(computedStyles['margin-right'] || 0);
  const mb = parseFloat(computedStyles['margin-bottom'] || 0);

  let changeLeft = ml - left;
  let changeRight = mr - right;
  let changeBottom = '';

  // Ghostkit column support
  const $col = $el.closest('.ghostkit-col');
  if ($col) {
    const $row = $el.closest('.ghostkit-grid');
    const rectRow = $row.getBoundingClientRect();
    const rectCol = $col.getBoundingClientRect();
    const leftRow = rectRow.left;
    const rightRow = window.innerWidth - rectRow.right;
    const leftCol = rectCol.left;
    const rightCol = window.innerWidth - rectCol.right;
    const bottomCol = rectCol.bottom;

    // We need to round numbers because in some situations the same blocks has different offsets, for example
    // Row right is 68
    // Col right is 68.015625
    // I don't know why :(
    if (Math.round(leftRow) !== Math.round(leftCol)) {
      changeLeft = leftCol - left + ml;
    }
    if (Math.round(rightRow) !== Math.round(rightCol)) {
      changeRight = rightCol - right + mr;
    }

    changeBottom = mb - (bottomCol - bottom);
  }

  return {
    'margin-left': `${changeLeft}px`,
    'margin-right': `${changeRight}px`,
    'margin-bottom': `${changeBottom}px`,
  };
}

/**
 * Stretch Background
 */
function stretch() {
  let changes = [];

  function applyChanges() {
    changes.forEach(({ $el, margins }) => Object.assign($el.style, margins));
    changes = [];
  }

  function measure($elements, getMargins) {
    $elements.forEach(($el) => {
      if (!$el.isConnected) {
        return;
      }

      // Margins of an outer background may move the ones nested in the same block.
      if (changes.some((change) => change.$el.parentNode.contains($el))) {
        applyChanges();
      }

      changes.push({ $el, margins: getMargins($el) });
    });
  }

  // Measure everything first, because a read after each write makes the browser redo the layout.
  measure($regular, getRegularMargins);
  measure($wpbColumns, getWPBColumnMargins);
  measure($blocks, getBlockMargins);
  applyChanges();
}

const throttledStretch = throttle(200, stretch);

function prepareElements($el) {
  const isStretchAttribute = $el.getAttribute('data-awb-stretch');

  if (isStretchAttribute && $el.parentNode.classList.contains('wpb_column')) {
    Object.assign($el.style, getWPBColumnMargins($el));
    $wpbColumns.push($el);
    return;
  }

  if (isStretchAttribute) {
    Object.assign($el.style, getRegularMargins($el));
    $regular.push($el);
    return;
  }

  if (settings.full_width_fallback && $el.parentNode.classList.contains('alignfull')) {
    Object.assign($el.style, getBlockMargins($el));
    $blocks.push($el);
  }
}

// init.
on('before-init', (e) => {
  prepareElements(e.target);
});

window.addEventListener('resize', throttledStretch, { passive: true });
window.addEventListener('orientationchange', throttledStretch, { passive: true });
window.addEventListener('load', throttledStretch, { passive: true });
