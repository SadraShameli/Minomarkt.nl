<?php

declare(strict_types=1);

namespace App\Listing;

enum PagerRoom: string
{
    case Always = 'always';
    case Wide = 'wide';
    case Narrow = 'narrow';

    private const int WIDE_PLACES = 7;

    private const int NARROW_PLACES = 5;

    private const int EDGE_PLACES = 2;

    public static function of(bool $inWide, bool $inNarrow): ?self
    {
        return match (true) {
            $inWide && $inNarrow => self::Always,
            $inWide => self::Wide,
            $inNarrow => self::Narrow,
            default => null,
        };
    }

    /**
     * @return list<int>
     */
    public static function widePages(int $current, int $total): array
    {
        return self::pages($current, $total, self::WIDE_PLACES);
    }

    /**
     * @return list<int>
     */
    public static function narrowPages(int $current, int $total): array
    {
        return self::pages($current, $total, self::NARROW_PLACES);
    }

    /**
     * @return list<int>
     */
    private static function pages(int $current, int $total, int $places): array
    {
        $run = $places - self::EDGE_PLACES;
        if ($total <= $places) {
            return range(1, $total);
        }
        if ($current < $run) {
            return [...range(1, $run), $total];
        }
        if ($current > $total - $run + 1) {
            return [1, ...range($total - $run + 1, $total)];
        }

        $around = intdiv($run - self::EDGE_PLACES, 2);

        return [1, ...range($current - $around, $current + $around), $total];
    }
}
