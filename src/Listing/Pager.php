<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class Pager
{
    /**
     * @param list<PagerItem> $items
     */
    private function __construct(
        public string $previousUrl,
        public string $nextUrl,
        public array $items,
    ) {
    }

    public static function of(int $current, int $total, PageAddress $address): ?self
    {
        if ($total < 2) {
            return null;
        }

        return new self(
            $current > 1 ? $address->forPage($current - 1) : '',
            $current < $total ? $address->forPage($current + 1) : '',
            self::items($current, $total, $address),
        );
    }

    /**
     * @return list<PagerItem>
     */
    private static function items(int $current, int $total, PageAddress $address): array
    {
        $wide = PagerRoom::widePages($current, $total);
        $narrow = PagerRoom::narrowPages($current, $total);
        $items = [];
        $lastWide = 0;
        $lastNarrow = 0;
        foreach (range(1, $total) as $page) {
            $inWide = in_array($page, $wide, true);
            $inNarrow = in_array($page, $narrow, true);
            $room = PagerRoom::of($inWide, $inNarrow);
            if ($room === null) {
                continue;
            }

            $gap = PagerRoom::of($inWide && $page - $lastWide > 1, $inNarrow && $page - $lastNarrow > 1);
            if ($gap !== null) {
                $items[] = PagerItem::gap($gap);
            }
            $items[] = PagerItem::page($room, $page, $address->forPage($page), $page === $current);
            $lastWide = $inWide ? $page : $lastWide;
            $lastNarrow = $inNarrow ? $page : $lastNarrow;
        }

        return $items;
    }
}
