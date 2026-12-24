<?php

declare(strict_types=1);

namespace App\Listing;

/**
 * @template T
 */
final readonly class ListSlice
{
    /**
     * @param list<T> $items
     */
    private function __construct(
        public array $items,
        public int $page,
        public int $pages,
    ) {
    }

    /**
     * @template TItem
     * @param list<TItem> $items
     * @return self<TItem>
     */
    public static function of(array $items, int $page, int $perPage): self
    {
        $pages = max(1, (int) ceil(count($items) / $perPage));
        $shown = min($pages, max(1, $page));

        return new self(array_slice($items, ($shown - 1) * $perPage, $perPage), $shown, $pages);
    }
}
