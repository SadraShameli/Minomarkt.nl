<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Schema\DayOfWeek;

final class OpeningHours
{
    /** @var array<string, OpeningHoursDay>|null */
    private static ?array $pickupDays = null;

    /** @var array<string, OpeningHoursDay>|null */
    private static ?array $shopDays = null;

    /**
     * @return array<string, OpeningHoursDay>
     */
    public static function pickupDays(): array
    {
        return self::$pickupDays ??= self::indexDays(self::pickupGroup(OptionsRepository::instance()->openingTimesRaw()));
    }

    /**
     * @return array<string, OpeningHoursDay>
     */
    public static function shopDays(): array
    {
        return self::$shopDays ??= self::indexDays(self::shopGroup(OptionsRepository::instance()->openingTimesRaw()));
    }

    public static function dailyPickup(): ?OpeningHoursDay
    {
        $open = self::openPickupDays();
        $ranges = array_unique(array_map(static fn (OpeningHoursDay $day): string => $day->open . '|' . $day->close, $open));

        return count($open) === count(DayOfWeek::cases()) && count($ranges) === 1 ? array_first($open) : null;
    }

    public static function pickupSummary(): string
    {
        $open = self::openPickupDays();
        if ($open === []) {
            return '';
        }

        $daily = self::dailyPickup();
        if ($daily !== null) {
            return sprintf(__('dagelijks van %1$s tot %2$s', 'minomarkt'), $daily->open, $daily->close);
        }

        $parts = [];
        foreach ($open as $day) {
            $parts[] = sprintf(__('%1$s van %2$s tot %3$s', 'minomarkt'), $day->day->dutchKey(), $day->open, $day->close);
        }

        return implode(', ', $parts);
    }

    /**
     * @return array<string, OpeningHoursDay>
     */
    private static function openPickupDays(): array
    {
        return array_filter(self::pickupDays(), static fn (OpeningHoursDay $day): bool => $day->isOpen());
    }

    /**
     * @param array<int, array<string, mixed>> $groups
     * @return array<string, mixed>
     */
    private static function pickupGroup(array $groups): array
    {
        foreach ($groups as $group) {
            if (!empty($group['is_pickup_hours'])) {
                return $group;
            }
        }

        return $groups[0] ?? [];
    }

    /**
     * @param array<int, array<string, mixed>> $groups
     * @return array<string, mixed>
     */
    private static function shopGroup(array $groups): array
    {
        foreach ($groups as $group) {
            if (empty($group['is_pickup_hours'])) {
                return $group;
            }
        }

        return [];
    }

    /**
     * @param array<string, mixed> $group
     * @return array<string, OpeningHoursDay>
     */
    private static function indexDays(array $group): array
    {
        $rows = $group['days'] ?? [];
        if (!is_array($rows)) {
            return [];
        }

        $days = [];
        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }

            $day = DayOfWeek::fromDutchKey((string) ($row['day'] ?? ''));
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
