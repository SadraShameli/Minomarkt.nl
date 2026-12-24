<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Schema\DayOfWeek;

final readonly class OpeningHoursGroup
{
    /**
     * @param array<string, OpeningHoursDay> $days
     */
    private function __construct(
        public bool $isPickup,
        public array $days,
    ) {
    }

    /**
     * @param array<int, array<string, mixed>> $groups
     * @return list<self>
     */
    public static function listOf(array $groups): array
    {
        return array_values(array_map(
            static fn (array $group): self => new self(!empty($group['is_pickup_hours']), self::days($group['days'] ?? null)),
            $groups,
        ));
    }

    /**
     * @return array<string, OpeningHoursDay>
     */
    private static function days(mixed $rows): array
    {
        $days = [];
        foreach (is_array($rows) ? $rows : [] as $row) {
            $day = is_array($row) ? DayOfWeek::fromDutchKey((string) ($row['day'] ?? '')) : null;
            if ($day === null) {
                continue;
            }

            $days[$day->dutchKey()] = new OpeningHoursDay(
                $day,
                (string) ($row['open'] ?? ''),
                (string) ($row['close'] ?? ''),
                !empty($row['closed']),
            );
        }

        return $days;
    }
}
