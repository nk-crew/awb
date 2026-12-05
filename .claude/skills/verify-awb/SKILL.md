---
name: verify-awb
description: Verify an AWB change in a running WordPress, the WPBakery frontend editor included. Use before reporting a change to backgrounds, rows, columns, or the AWB container as working.
---

# Verify AWB

This repository has no WordPress of its own. `wp-local.sh` builds a throwaway site outside the checkout: the latest WordPress on SQLite, served by `php -S`, with WPBakery and this checkout's `dist/advanced-backgrounds` linked in and active.

## Start

Needs PHP, Node, Google Chrome, and the licensed WPBakery zip, which is not in this repository.

```sh
npm install && npm run build
export WPBAKERY_ZIP=/path/to/wpbakery-page-builder.zip
.claude/skills/verify-awb/wp-local.sh start
```

The first `start` downloads WordPress and the SQLite plugin, signs up `admin` with a random password (the file it prints), seeds an "AWB check" page, and installs Playwright beside the site. A setup that stopped halfway runs again in full on the next `start`. Later starts reuse the site, and a running server is reused too. The site follows the build, so run `npm run build` again after each change. `wp-local.sh path` prints the site folder; delete it to start over. Each checkout gets its own site and port, which `start` prints; `AWB_WP_PORT` picks the port when the site is first set up.

## WPBakery check

```sh
.claude/skills/verify-awb/wp-local.sh check
.claude/skills/verify-awb/wp-local.sh stop
```

`check` opens the seeded page on the site and in the WPBakery frontend editor and prints `ok` or `fail` per step, exiting non-zero on any failure or page error. It asserts:

- The AWB background stays the last child of its own row, and the row has exactly one background layer.
- The first column keeps its WPBakery design class and its padding.
- The standalone AWB container and the text inside it are there.

It checks these on the page as served, before AWB's script runs, and after AWB initializes (its wrapper gets `nk-awb-rendered`); in the editor on load and after AWB initializes; after **Save Changes** in the row's edit panel; and on the published page after **Update**. The served page has no layout, so the padding is checked on the rendered steps only.

A change to how AWB renders in WPBakery that this page does not cover (a column background, a video, a stretched row) gets a case added to the seed in `wp-local.sh` and to `check-wpbakery.cjs`, not a one-off script. To try it by hand, sign in at the address `start` prints and open the page with WPBakery's frontend editor.
