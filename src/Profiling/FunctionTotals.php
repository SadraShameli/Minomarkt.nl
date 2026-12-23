<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class FunctionTotals
{
    public function __construct(
        public string $name,
        public float $ownMs,
        public float $totalMs,
        public ?float $calls,
    ) {
    }
}
