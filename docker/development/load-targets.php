<?php

declare(strict_types=1);

use App\Development\LoadTargets;
use App\Development\LoadTargetsFailed;

require_once __DIR__ . '/bootstrap.php';

try {
    fwrite(STDOUT, implode("\n", (new LoadTargets((int) getenv('MINOMARKT_HTTPS_PORT')))->urls()) . "\n");
} catch (LoadTargetsFailed $exception) {
    fwrite(STDERR, $exception->getMessage() . "\n");
    exit(1);
}
