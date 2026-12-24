<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Schema\DayOfWeek;

final readonly class OpeningHoursRow
{
    /**
     * @param non-empty-list<DayOfWeek> $days
     */
    public function __construct(
        public array $days,
        public string $pickup,
        public string $shop,
    ) {
    }

    public function with(DayOfWeek $day): self
    {
        return new self([...$this->days, $day], $this->pickup, $this->shop);
    }

    public function hasSameHours(self $other): bool
    {
        return $this->pickup === $other->pickup && $this->shop === $other->shop;
    }

    public function label(): string
    {
        $first = $this->days[0];
        $last = $this->days[count($this->days) - 1];

        return $first === $last
            ? ucfirst($first->dutchKey())
            : sprintf(__('%1$s t/m %2$s', 'minomarkt'), ucfirst($first->dutchKey()), $last->dutchKey());
    }

    public function dayNumbers(): string
    {
        return implode(' ', array_map(static fn (DayOfWeek $day): int => $day->isoNumber(), $this->days));
    }

    public function isToday(): bool
    {
        return in_array(DayOfWeek::today(), $this->days, true);
    }
}
