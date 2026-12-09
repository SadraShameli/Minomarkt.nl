<?php

declare(strict_types=1);

use App\Development\DevelopmentEnvironmentFailed;
use App\Development\DevelopmentObjectCacheToken;

require_once __DIR__ . '/bootstrap.php';

try {
    fwrite(STDOUT, (new DevelopmentObjectCacheToken())->read());
} catch (DevelopmentEnvironmentFailed $exception) {
    fwrite(STDERR, $exception->getMessage() . "\n");
    exit(1);
}
