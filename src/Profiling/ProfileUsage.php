<?php

declare(strict_types=1);

namespace App\Profiling;

final readonly class ProfileUsage
{
    public function __construct(public int $files, public int $bytes)
    {
    }

    public function fits(int $bytes, ProfileLimits $limits): bool
    {
        return $this->files < $limits->files && $this->bytes + $bytes <= $limits->bytes;
    }

    public function size(): string
    {
        return (string) size_format($this->bytes, 1);
    }
}
