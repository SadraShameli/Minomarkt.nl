<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Schema\DayOfWeek;

final readonly class OpeningHoursDay
{
    public function __construct(
        public DayOfWeek $day,
        public string $open,
        public string $close,
        public bool $closed,
    ) {
    }

    public function isOpen(): bool
    {
        return !$this->closed && $this->open !== '' && $this->close !== '';
    }
}
