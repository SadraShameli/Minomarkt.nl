<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Cache\EdgeCacheLifetime;
use App\Core\Cache\EdgeCacheTag;
use App\Order\PickupClosure;
use App\Schema\DayOfWeek;

final readonly class OpeningStatus implements \JsonSerializable
{
    /**
     * @param array<int, OpeningHoursDay> $days
     * @param array<string, OpeningHoursDay> $exceptions
     */
    private function __construct(
        public OpeningService $service,
        private array $days,
        private array $exceptions,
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

        EdgeCacheTag::OpeningHours->tag();
        EdgeCacheLifetime::endToday('mino opening status of today');

        return new self($service, $days, $service->exceptions());
    }

    public function withOrderHint(): self
    {
        return new self($this->service, $this->days, $this->exceptions, OrderHint::build($this->days));
    }

    public function text(): string
    {
        $today = $this->exceptions[current_datetime()->format(PickupClosure::DATE_FORMAT)] ?? $this->days[DayOfWeek::today()->isoNumber()] ?? null;
        if ($today === null || !$today->isOpen()) {
            return $this->closedText();
        }

        return sprintf($this->todayText(), $today->open, $today->close);
    }

    /**
     * @return array{timeZone: string, days: array<int, array{open: string, close: string}>, exceptions: \stdClass, openText: string, todayText: string, tomorrowText: string, pastText: string, closedText: string, orderHint: OrderHint|null}
     */
    public function jsonSerialize(): array
    {
        return [
            'timeZone' => wp_timezone_string(),
            'days' => array_map(self::hours(...), array_filter($this->days, static fn (OpeningHoursDay $day): bool => $day->isOpen())),
            'exceptions' => (object) array_map(static fn (OpeningHoursDay $day): ?array => $day->isOpen() ? self::hours($day) : null, $this->exceptions),
            'openText' => __('Nu open tot %2$s', 'minomarkt'),
            'todayText' => $this->todayText(),
            'tomorrowText' => __('Morgen open van %1$s tot %2$s', 'minomarkt'),
            'pastText' => __('Nu gesloten', 'minomarkt'),
            'closedText' => $this->closedText(),
            'orderHint' => $this->orderHint,
        ];
    }

    /**
     * @return array{open: string, close: string}
     */
    private static function hours(OpeningHoursDay $day): array
    {
        return ['open' => $day->open, 'close' => $day->close];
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
