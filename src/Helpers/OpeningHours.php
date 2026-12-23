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
        if (self::$pickupDays === null) {
            $groups = self::groups();
            $pickup = array_find($groups, static fn (OpeningHoursGroup $group): bool => $group->isPickup) ?? array_first($groups);
            self::$pickupDays = $pickup->days ?? [];
        }

        return self::$pickupDays;
    }

    /**
     * @return array<string, OpeningHoursDay>
     */
    public static function shopDays(): array
    {
        return self::$shopDays ??= array_find(self::groups(), static fn (OpeningHoursGroup $group): bool => !$group->isPickup)->days ?? [];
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
     * @return list<OpeningHoursGroup>
     */
    private static function groups(): array
    {
        return OpeningHoursGroup::listOf(OptionsRepository::instance()->openingTimesRaw());
    }
}
