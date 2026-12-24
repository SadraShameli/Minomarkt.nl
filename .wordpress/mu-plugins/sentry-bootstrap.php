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

$sentry_traces_rate = defined('WP_SENTRY_PHP_DSN') && get_option('options_sentry_enabled')
    ? min(1.0, (float) get_option('options_sentry_traces_sample_rate', 0))
    : 0.0;
if ($sentry_traces_rate > 0 && !defined('WP_SENTRY_TRACES_SAMPLE_RATE') && !defined('WP_SENTRY_CLIENTBUILDER_CALLBACK')) {
    define('WP_SENTRY_TRACES_SAMPLE_RATE', $sentry_traces_rate);
    define('WP_SENTRY_BROWSER_TRACE_PROPAGATION', false);
    define('WP_SENTRY_TRACING_FEATURES', [
        'db' => ['spans' => false, 'breadcrumbs' => false],
        'http' => ['spans' => true, 'breadcrumbs' => false],
        'transients' => ['spans' => false, 'breadcrumbs' => false],
    ]);
    define('WP_SENTRY_CLIENTBUILDER_CALLBACK', static function (Sentry\ClientBuilder $builder) use ($sentry_traces_rate): void {
        $builder->getOptions()->setTracesSampler(static fn (): float => random_int(1, 1_000_000) <= $sentry_traces_rate * 1_000_000 ? 1.0 : 0.0);
    });
}
