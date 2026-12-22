<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\PickupClosure;
use App\Order\PickupClosureRepository;
use App\Schema\DayOfWeek;

final readonly class OpeningStatus implements \JsonSerializable
{
    /**
     * @param array<int, OpeningHoursDay> $days
     * @param list<string> $closedDates
     */
    private function __construct(
        private array $days,
        private array $closedDates,
    ) {
    }

    public static function build(): ?self
    {
        $days = [];
        foreach (OpeningHours::pickupDays() as $day) {
            $days[$day->day->isoNumber()] = $day;
        }

        if ($days === []) {
            return null;
        }

        return new self($days, array_map(
            static fn (PickupClosure $closure): string => $closure->dateKey(),
            (new PickupClosureRepository())->upcoming(),
        ));
    }

    public function text(): string
    {
        $today = $this->days[DayOfWeek::today()->isoNumber()] ?? null;
        if ($today === null || !$today->isOpen() || in_array(wp_date(PickupClosure::DATE_FORMAT), $this->closedDates, true)) {
            return $this->closedText();
        }

        return sprintf($this->todayText(), $today->open, $today->close);
    }

    /**
     * @return array{timeZone: string, days: array<int, array{open: string, close: string}>, closedDates: list<string>, openText: string, todayText: string, closedText: string}
     */
    public function jsonSerialize(): array
    {
        return [
            'timeZone' => wp_timezone_string(),
            'days' => array_map(
                static fn (OpeningHoursDay $day): array => ['open' => $day->open, 'close' => $day->close],
                array_filter($this->days, static fn (OpeningHoursDay $day): bool => $day->isOpen()),
            ),
            'closedDates' => $this->closedDates,
            'openText' => __('Nu open tot %2$s', 'minomarkt'),
            'todayText' => $this->todayText(),
            'closedText' => $this->closedText(),
        ];
    }

    private function todayText(): string
    {
        return __('Vandaag open van %1$s tot %2$s', 'minomarkt');
    }

    private function closedText(): string
    {
        return __('Vandaag gesloten', 'minomarkt');
    }
}
