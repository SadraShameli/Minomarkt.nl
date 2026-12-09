<?php

declare(strict_types=1);

use App\Development\DevelopmentNetwork;
use App\Development\DevelopmentNetworkCommand;
use App\Development\DevelopmentNetworkFailed;
use App\Development\DevelopmentProcessFailed;

require_once __DIR__ . '/bootstrap.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    try {
        $command = DevelopmentNetworkCommand::tryFrom($argv[1] ?? DevelopmentNetworkCommand::Ensure->value);
        if ($command === null) {
            throw new DevelopmentNetworkFailed('unknown command');
        }
        (new DevelopmentNetwork(dirname(__DIR__, 2)))->run($command);
    } catch (DevelopmentNetworkFailed|DevelopmentProcessFailed $exception) {
        fwrite(STDERR, $exception->getMessage() . "\n");
        exit(1);
    }
}
