<?php

declare(strict_types=1);

if (PHP_SAPI !== 'cli' || !defined('WP_CLI') || !WP_CLI) {
    throw new RuntimeException('The storefront check requires WP-CLI.');
}

foreach ((new App\Deployment\StorefrontCheck())->run() as $address) {
    WP_CLI::log(sprintf('Works: %s', $address));
}
