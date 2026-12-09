<?php

declare(strict_types=1);

namespace App\Cli\Schedule;

final readonly class DailySchedule implements Schedule
{
    private const int CATCH_UP_MINUTES = 60;

    public function __construct(
        private int $hour,
        private int $minute = 0,
    ) {
    }

    public function isDue(\DateTimeImmutable $now, ?\DateTimeImmutable $lastRun): bool
    {
        $slot = $now->setTime($this->hour, $this->minute);
        $catchUpEnd = $slot->modify('+' . self::CATCH_UP_MINUTES . ' minutes');

        return $now >= $slot && $now < $catchUpEnd && ($lastRun === null || $lastRun < $slot);
    }

    public function describe(): string
    {
        return sprintf('dagelijks om %02d:%02d', $this->hour, $this->minute);
    }
}
