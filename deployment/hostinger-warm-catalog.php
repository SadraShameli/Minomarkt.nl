<?php

declare(strict_types=1);

if (PHP_SAPI !== 'cli' || !defined('WP_CLI') || !WP_CLI) {
    throw new RuntimeException('Catalog preloading requires WP-CLI.');
}

$warmed = (new App\Core\Cache\CatalogCacheWarmer())->warmStorefront();
WP_CLI::log(sprintf('Preloaded %d public catalog URLs.', $warmed));
