<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Schema\DayOfWeek;

final class OpeningHoursTable
{
    /**
     * @return list<OpeningHoursRow>
     */
    public static function build(): array
    {
        $pickup = OpeningHours::pickupDays();
        $shop = OpeningHours::shopDays();
        $rows = [];
        foreach (DayOfWeek::cases() as $day) {
            $key = $day->dutchKey();
            if (!isset($pickup[$key]) && !isset($shop[$key])) {
                continue;
            }

            $row = new OpeningHoursRow([$day], self::hours($pickup[$key] ?? null), self::hours($shop[$key] ?? null));
            $previous = array_last($rows);
            if ($previous !== null && $previous->hasSameHours($row)) {
                array_pop($rows);
                $row = $previous->with($day);
            }

            $rows[] = $row;
        }

        return $rows;
    }

    private static function hours(?OpeningHoursDay $day): string
    {
        return $day !== null && $day->isOpen()
            ? sprintf(__('%1$s – %2$s', 'minomarkt'), $day->open, $day->close)
            : __('Gesloten', 'minomarkt');
    }
}
