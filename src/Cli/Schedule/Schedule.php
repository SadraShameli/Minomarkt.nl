<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

interface Schedule
{
    public function isDue(\DateTimeImmutable $now, ?\DateTimeImmutable $lastRun): bool;

    public function describe(): string;
}
