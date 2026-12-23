<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\PickupClosure;
use App\Schema\DayOfWeek;

final readonly class OpeningStatus implements \JsonSerializable
{
    /**
     * @param array<int, OpeningHoursDay> $days
     * @param list<string> $closedDates
     */
    private function __construct(
        public OpeningService $service,
        private array $days,
        private array $closedDates,
        private ?OrderHint $orderHint = null,
    ) {
    }

    public static function build(OpeningService $service = OpeningService::Pickup): ?self
    {
        $days = [];
        foreach ($service->days() as $day) {
            $days[$day->day->isoNumber()] = $day;
        }

        if ($days === []) {
            return null;
        }

        return new self($service, $days, $service->closedDates());
    }

    public function withOrderHint(): self
    {
        return new self($this->service, $this->days, $this->closedDates, OrderHint::build($this->days));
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
     * @return array{timeZone: string, days: array<int, array{open: string, close: string}>, closedDates: list<string>, openText: string, todayText: string, tomorrowText: string, pastText: string, closedText: string, orderHint: OrderHint|null}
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
            'tomorrowText' => __('Morgen open van %1$s tot %2$s', 'minomarkt'),
            'pastText' => __('Nu gesloten', 'minomarkt'),
            'closedText' => $this->closedText(),
            'orderHint' => $this->orderHint,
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
