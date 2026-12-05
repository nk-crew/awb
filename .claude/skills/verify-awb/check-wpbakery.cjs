// Drives the seeded page through the WPBakery frontend editor and exits non-zero on any broken step.
const fs = require('fs');
const path = require('path');

const [wp, url] = process.argv.slice(2);
const { chromium } = require(path.join(wp, 'pw/node_modules/playwright'));
const pass = fs.readFileSync(path.join(wp, 'admin-password'), 'utf8').trim();
const id = fs.readFileSync(path.join(wp, 'page-id'), 'utf8').trim();

function inspect(doc) {
  const row = [...doc.querySelectorAll('.vc_row')].find((r) =>
    r.querySelector(':scope > .nk-awb-wrap')
  );
  const col = row && row.querySelector('.wpb_column');
  const inner = col && (col.querySelector('.vc_column-inner') || col);
  return {
    backgrounds: row ? row.querySelectorAll(':scope > .nk-awb-wrap').length : 0,
    backgroundLast: !!row && row.lastElementChild.classList.contains('nk-awb-wrap'),
    columnClass: !!inner && /\bvc_custom_\d+/.test(inner.className),
    columnPadding: inner && doc.defaultView ? getComputedStyle(inner).paddingTop : null,
    container: [...doc.querySelectorAll('.nk-awb:not(.vc_row)')].some((e) =>
      e.textContent.includes('Inside container')
    ),
  };
}

let failed = false;
function report(step, state) {
  const bad = Object.entries({
    'one background': state.backgrounds === 1,
    'background last in its row': state.backgroundLast,
    'first column keeps its design class': state.columnClass,
    'first column keeps its padding': [null, '40px'].includes(state.columnPadding),
    'container and its child present': state.container,
  })
    .filter(([, ok]) => !ok)
    .map(([name]) => name);
  failed ||= bad.length > 0;
  console.log(bad.length ? `fail ${step}: ${bad.join(', ')}` : `ok ${step}`);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const check = (target) => target.evaluate(`(${inspect})(document)`);
  const checkServed = (target) =>
    target.evaluate(
      `fetch(location.href).then((r) => r.text()).then((t) => (${inspect})(new DOMParser().parseFromString(t, 'text/html')))`
    );

  await page.goto(`${url}/wp-login.php`);
  await page.fill('#user_login', 'admin');
  await page.fill('#user_pass', pass);
  await Promise.all([page.waitForNavigation(), page.click('#wp-submit')]);

  await page.goto(`${url}/?page_id=${id}`);
  report('page as served, before AWB initializes', await checkServed(page));
  await page.waitForSelector('.vc_row > .nk-awb-wrap.nk-awb-rendered');
  report('page after AWB initializes', await check(page));

  await page.goto(`${url}/wp-admin/post.php?vc_action=vc_inline&post_id=${id}&post_type=page`);
  const frame = await (await page.waitForSelector('#vc_inline-frame')).contentFrame();
  await frame.waitForSelector('.vc_row > .nk-awb-wrap', { timeout: 30000 });
  const promo = page.locator(
    '#vc_ui-helper-promo-popup [data-vc-ui-element="button-close"]:visible'
  );
  if (await promo.count()) await promo.first().click();
  report('editor on load', await check(frame));
  await frame.waitForSelector('.vc_row > .nk-awb-wrap.nk-awb-rendered');
  await page.waitForTimeout(1500);
  report('editor after AWB initializes', await check(frame));

  await page.evaluate(() => {
    const row = window.vc.shortcodes.find(
      (m) => m.get('shortcode') === 'vc_row' && m.getParam('awb_type')
    );
    window.vc.edit_element_block_view.render(row);
  });
  await page.waitForFunction(() => window.vc.edit_element_block_view.panelInit);
  const color = `#${Math.floor(Math.random() * 0xffffff)
    .toString(16)
    .padStart(6, '0')}`;
  await page.evaluate((value) => {
    window.vc.edit_element_block_view.$el.find('[name="awb_color"]').val(value).trigger('change');
  }, color);
  const hasColor = (value) =>
    [...document.querySelectorAll('.vc_row > .nk-awb-wrap.nk-awb-rendered')].some((e) =>
      e.outerHTML.includes(value)
    );
  const action = (name) => (r) => (r.request().postData() || '').includes(`action=${name}`);
  const rerender = page.waitForResponse(action('vc_load_shortcode'));
  await page.click('[data-vc-ui-element="button-save"]:visible');
  await rerender;
  await frame.waitForFunction(hasColor, color);
  await page.waitForTimeout(1000);
  report('editor after Save Changes', await check(frame));

  const saved = page.waitForResponse(action('vc_save'));
  await page.click('#vc_button-update:visible');
  await saved;
  await page.goto(`${url}/?page_id=${id}`);
  await page.waitForFunction(hasColor, color, { timeout: 5000 }).catch(() => {
    failed = true;
    console.log('fail Update: the published page lacks the color set in Save Changes');
  });
  report('page after Update', await check(page));

  if (errors.length) {
    failed = true;
    console.log(`fail page errors: ${errors.join(' | ')}`);
  }
  await browser.close();
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
