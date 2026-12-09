<?php

defined('ABSPATH') || exit;

$sentry_php_dsn = get_option('options_sentry_php_dsn', '');
if (!empty($sentry_php_dsn) && !defined('WP_SENTRY_PHP_DSN')) {
    define('WP_SENTRY_PHP_DSN', (string) $sentry_php_dsn);
}

$sentry_browser_dsn = get_option('options_sentry_browser_dsn', '');
if (!empty($sentry_browser_dsn) && !defined('WP_SENTRY_BROWSER_DSN')) {
    define('WP_SENTRY_BROWSER_DSN', (string) $sentry_browser_dsn);
}
