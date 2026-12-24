<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Helpers\TimeRange;

final readonly class PickupWindow
{
    public function __construct(
        public string $open,
        public string $close,
    ) {
    }

    public function label(): string
    {
        return TimeRange::join($this->open, $this->close);
    }

    public function contains(\DateTimeImmutable $start, \DateTimeImmutable $end): bool
    {
        $date = $start->format('Y-m-d');
        $timezone = $start->getTimezone();

        return $end > $start
            && $end->format('Y-m-d') === $date
            && $start >= new \DateTimeImmutable($date . ' ' . $this->open, $timezone)
            && $end <= new \DateTimeImmutable($date . ' ' . $this->close, $timezone);
    }
}
