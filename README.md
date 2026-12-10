# Advanced WordPress Backgrounds with Gutenberg support. Images, Videos and Parallax

- Site https://wpbackgrounds.com/
- WordPress Plugin https://wordpress.org/plugins/advanced-backgrounds/

## Development

### Requirements

| Prerequisite              | How to check  | How to install                                  |
| ------------------------- | ------------- | ----------------------------------------------- |
| PHP >= 5.5.9              | `php -v`      | [php.net](https://php.net/manual/en/install.php) |
| Node.js >= 6.x.x          | `node -v`     | [nodejs.org](https://nodejs.org/)                |
| Composer >= 1.0.0	        | `composer -V` | [getcomposer.org](https://getcomposer.org)       |

### Installation

- Run `npm install` in the command line. Or if you need to update some dependencies, run `npm update`

### Building

- `npm run build` to run build
- `npm run watch` to run build and start files watcher
- `npm run production` to run build and prepare zip files for production

### Linting

We use `pre-commit` and `pre-push` hooks for Git to lint sources with `phpcs`, `eslint` and `stylelint` tasks.

NPM commands to work with linting:

- `npm run lint` to show `all` lint errors (described below)
- `npm run lint-fix` to automatically fix some of `all` linters errors (described below)
- `npm run php-lint` to show `phpcs` errors
- `npm run php-lint-fix` to automatically fix some of the `phpcs` errors
- `npm run js-lint` to show `eslint` errors
- `npm run js-lint-fix` to automatically fix some of the `eslint` errors
- `npm run css-lint` to show `stylelint` errors
- `npm run css-lint-fix` to automatically fix some of the `stylelint` errors

All linters compatible with the modern IDE and code editors.

## Changelog notes

See [Changelog notes](.changeset/README.md) for adding and previewing notes for future releases.

## WordPress.org changelog

Keep full release notes in `CHANGELOG.md`, and add the same entry to the Changelog section of
`src/readme.md`. Then run `npm run changelog:trim`. It keeps whole recent releases under the
4,950-word target and preserves the archive link. The newest release can use the full 5,000-word
WordPress.org limit, including the link. `npm run lint:readme` checks the section, and a `v*` tag
deploys only when the check passes.
