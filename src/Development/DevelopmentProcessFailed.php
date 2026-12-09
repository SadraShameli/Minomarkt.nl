<?php

declare(strict_types=1);

namespace App\Development;

use RuntimeException;

final class DevelopmentProcessFailed extends RuntimeException
{
    public function __construct(string $command, string $details = '')
    {
        parent::__construct('Local setup command failed: ' . basename($command) . ($details !== '' ? ': ' . $details : '.'));
    }
}
