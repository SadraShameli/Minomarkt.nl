<?php

declare(strict_types=1);

use App\Development\DevelopmentProcessFailed;
use App\Development\DevelopmentTls;
use App\Development\DevelopmentTlsCommand;
use App\Development\DevelopmentTlsFailed;

require_once __DIR__ . '/bootstrap.php';

if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    try {
        $command = DevelopmentTlsCommand::tryFrom($argv[1] ?? DevelopmentTlsCommand::Certificate->value);
        if ($command === null) {
            throw new DevelopmentTlsFailed('unknown command');
        }
        fwrite(STDOUT, (new DevelopmentTls(dirname(__DIR__, 2)))->run($command));
    } catch (DevelopmentTlsFailed|DevelopmentProcessFailed $exception) {
        fwrite(STDERR, $exception->getMessage() . "\n");
        exit(1);
    }
}
