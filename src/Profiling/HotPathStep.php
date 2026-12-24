<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class HotPathStep
{
    public function __construct(public string $name, public float $share)
    {
    }
}
