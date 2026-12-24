<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfileRun
{
    public function __construct(public string $name, public ProfileUsage $usage)
    {
    }
}
