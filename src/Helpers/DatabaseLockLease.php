<?php

declare(strict_types=1);

namespace App\Helpers;

final class DatabaseLockLease
{
    private bool $held = true;

    /** @param \Closure(): void $release */
    public function __construct(private readonly \Closure $release)
    {
    }

    public function release(): void
    {
        if ($this->held) {
            $this->held = false;
            ($this->release)();
        }
    }

    public function __destruct()
    {
        $this->release();
    }
}
