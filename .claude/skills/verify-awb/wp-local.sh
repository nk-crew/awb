#!/usr/bin/env bash
# Throwaway WordPress with SQLite, WPBakery, and this checkout's built AWB.
# Usage: wp-local.sh start | check | stop | path
set -euo pipefail

root=$(git rev-parse --show-toplevel)
key=$(printf '%s' "$root" | shasum | cut -c1-8)
tmp="${TMPDIR:-/tmp}"
wp="${AWB_WP_DIR:-${tmp%/}/awb-wp-$key}"
if [[ -f "$wp/port" ]]; then port=$(cat "$wp/port"); else port="${AWB_WP_PORT:-$((8800 + 16#${key:0:4} % 100))}"; fi
url="http://localhost:$port"
zip="${WPBAKERY_ZIP:-}"

running() { [[ -f "$wp/server.pid" ]] && kill -0 "$(cat "$wp/server.pid")" 2>/dev/null; }

setup() {
  [[ -f "$zip" ]] || { echo "Set WPBAKERY_ZIP to the WPBakery plugin zip (licensed, not in this repository)" >&2; exit 1; }
  [[ -f "$root/dist/advanced-backgrounds/advanced-backgrounds.php" ]] || { echo "Run npm run build first" >&2; exit 1; }
  rm -rf "$wp/site" "$wp/wordpress" "$wp/ready"
  mkdir -p "$wp"
  echo "$port" > "$wp/port"
  curl -fsSL https://wordpress.org/latest.zip -o "$wp/wordpress.zip"
  unzip -q "$wp/wordpress.zip" -d "$wp" && mv "$wp/wordpress" "$wp/site"
  curl -fsSL https://downloads.wordpress.org/plugin/sqlite-database-integration.zip -o "$wp/sqlite.zip"
  unzip -q "$wp/sqlite.zip" -d "$wp/site/wp-content/plugins"
  sed -e "s#{SQLITE_IMPLEMENTATION_FOLDER_PATH}#$wp/site/wp-content/plugins/sqlite-database-integration#" \
    -e 's#{SQLITE_PLUGIN}#sqlite-database-integration/load.php#' \
    "$wp/site/wp-content/plugins/sqlite-database-integration/db.copy" > "$wp/site/wp-content/db.php"
  unzip -q "$zip" -d "$wp/site/wp-content/plugins"
  ln -s "$root/dist/advanced-backgrounds" "$wp/site/wp-content/plugins/advanced-backgrounds"
  cat > "$wp/site/wp-config.php" <<EOF
<?php
define( 'DB_NAME', 'awb' );
define( 'WP_HOME', '$url' );
define( 'WP_SITEURL', '$url' );
define( 'WP_HTTP_BLOCK_EXTERNAL', true );
define( 'WP_DEBUG', true );
define( 'WP_DEBUG_LOG', true );
define( 'WP_DEBUG_DISPLAY', false );
\$table_prefix = 'wp_';
require_once __DIR__ . '/wp-settings.php';
EOF
  openssl rand -hex 12 > "$wp/admin-password"
  php -r '
    define( "WP_INSTALLING", true );
    $_SERVER["HTTP_HOST"] = "localhost";
    require $argv[1] . "/wp-load.php";
    require_once ABSPATH . "wp-admin/includes/upgrade.php";
    require_once ABSPATH . "wp-admin/includes/plugin.php";
    wp_install( "AWB local", "admin", "admin@example.com", false, "", $argv[2] );
    foreach ( array( "js_composer/js_composer.php", "advanced-backgrounds/advanced-backgrounds.php" ) as $p ) {
      $r = activate_plugin( $p );
      if ( is_wp_error( $r ) ) { fwrite( STDERR, $r->get_error_message() . "\n" ); exit( 1 ); }
    }
    echo wp_insert_post( array(
      "post_type"    => "page",
      "post_status"  => "publish",
      "post_title"   => "AWB check",
      "post_content" => "[vc_row awb_type=\"color\" awb_color=\"#cc0000\"][vc_column css=\".vc_custom_1{padding-top: 40px !important;}\"][vc_column_text]First column[/vc_column_text][/vc_column][/vc_row]"
        . "[vc_row][vc_column][nk_awb awb_type=\"color\" awb_color=\"#0000cc\"][vc_column_text]Inside container[/vc_column_text][/nk_awb][/vc_column][/vc_row]",
    ) );
  ' "$wp/site" "$(cat "$wp/admin-password")" > "$wp/page-id"
  npm install --prefix "$wp/pw" --no-audit --no-fund --silent playwright@1.58
  touch "$wp/ready"
}

case "${1:-}" in
  start)
    if running; then echo "reused $url"; exit 0; fi
    if curl -s "$url" -o /dev/null; then
      echo "Port $port is taken by another server. Delete $wp and start again with AWB_WP_PORT set to a free port." >&2
      exit 1
    fi
    [[ -f "$wp/ready" ]] || setup
    nohup php -S "localhost:$port" -t "$wp/site" > "$wp/server.log" 2>&1 &
    echo $! > "$wp/server.pid"
    for _ in $(seq 50); do curl -fsS "$url/wp-login.php" -o /dev/null 2>/dev/null && break; sleep 0.2; done
    running && curl -fsS "$url/wp-login.php" -o /dev/null || { cat "$wp/server.log" >&2; exit 1; }
    echo "started $url  user admin  password $wp/admin-password"
    ;;
  stop)
    if running; then
      pid=$(cat "$wp/server.pid")
      kill "$pid"
      while kill -0 "$pid" 2>/dev/null; do sleep 0.1; done
      echo "stopped"
    fi
    rm -f "$wp/server.pid"
    ;;
  check) node "$root/.claude/skills/verify-awb/check-wpbakery.cjs" "$wp" "$url" ;;
  path) echo "$wp" ;;
  *) echo "Usage: $0 start | check | stop | path" >&2; exit 2 ;;
esac
