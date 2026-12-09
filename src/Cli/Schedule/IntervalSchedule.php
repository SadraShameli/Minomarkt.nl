<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

final readonly class IntervalSchedule implements Schedule
{
    public function __construct(private int $minutes)
    {
    }

    public function isDue(\DateTimeImmutable $now, ?\DateTimeImmutable $lastRun): bool
    {
        return $lastRun === null || $now->getTimestamp() - $lastRun->getTimestamp() >= $this->minutes * MINUTE_IN_SECONDS;
    }

    public function describe(): string
    {
        return sprintf('elke %d min', $this->minutes);
    }
}
