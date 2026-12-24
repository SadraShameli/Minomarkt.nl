<?php

declare(strict_types=1);

namespace Minomarkt\Profiler;

use App\Profiling\RequestProfiler;

if (!defined('ABSPATH') || (!extension_loaded('excimer') && !extension_loaded('tideways_xhprof'))) {
    return;
}

(static function (): void {
    $session = wp_load_alloptions()['mino_profile_session'] ?? null;
    $source = WP_CONTENT_DIR . '/themes/minomarkt/src/Profiling/';
    if (!is_string($session) || !is_file($source . 'RequestProfiler.php')) {
        return;
    }

    spl_autoload_register(static function (string $class) use ($source): void {
        $prefix = 'App\\Profiling\\';
        $file = $source . substr($class, strlen($prefix)) . '.php';
        if (str_starts_with($class, $prefix) && is_file($file)) {
            require_once $file;
        }
    });

    try {
        RequestProfiler::begin($session);
    } catch (\Throwable $error) {
        RequestProfiler::fail($error);
    }
})();
