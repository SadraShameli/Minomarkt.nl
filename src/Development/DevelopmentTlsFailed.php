<?php

declare(strict_types=1);

namespace App\Development;

use RuntimeException;

final class DevelopmentTlsFailed extends RuntimeException
{
    public function __construct(string $operation)
    {
        parent::__construct('Local HTTPS setup failed: ' . $operation . '.');
    }
}
