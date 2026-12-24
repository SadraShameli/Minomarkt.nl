<?php

declare(strict_types=1);

namespace App\Development;

final class LoadTargetsFailed extends \RuntimeException
{
    public function __construct(string $reason)
    {
        parent::__construct('Load test: ' . $reason);
    }
}
