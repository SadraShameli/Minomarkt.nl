<?php

declare(strict_types=1);

use App\Development\DevelopmentEnvironment;
use App\Development\DevelopmentEnvironmentCommand;
use App\Development\DevelopmentEnvironmentFailed;

require_once __DIR__ . '/bootstrap.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    try {
        $command = DevelopmentEnvironmentCommand::tryFrom($argv[1] ?? DevelopmentEnvironmentCommand::Urls->value);
        if ($command === null) {
            throw new DevelopmentEnvironmentFailed('unknown command');
        }
        fwrite(STDOUT, (new DevelopmentEnvironment(dirname(__DIR__, 2)))->run($command));
    } catch (DevelopmentEnvironmentFailed $exception) {
        fwrite(STDERR, $exception->getMessage() . "\n");
        exit(1);
    }
}
