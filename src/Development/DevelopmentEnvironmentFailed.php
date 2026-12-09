<?php

declare(strict_types=1);

namespace App\Development;

use RuntimeException;

final class DevelopmentEnvironmentFailed extends RuntimeException
{
    public function __construct(string $operation)
    {
        parent::__construct('Local development configuration failed: ' . $operation . '.');
    }
}
