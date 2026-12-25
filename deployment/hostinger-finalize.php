<?php

declare(strict_types=1);

if (PHP_SAPI !== 'cli' || !defined('WP_CLI') || !WP_CLI) {
    throw new RuntimeException('Deployment finalization requires WP-CLI.');
}

$path = $args[0] ?? '';
if (!is_string($path)) {
    throw new RuntimeException('Invalid deployment bundle path.');
}

array_map(WP_CLI::warning(...), (new App\Deployment\HostingerDeployment())->finish($path));

WP_CLI::success('Hostinger authentication, credential format and managed cache verified.');
