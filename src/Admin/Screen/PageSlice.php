<?php

declare(strict_types=1);

namespace App\Admin\Screen;

/**
 * @template T
 */
final readonly class PageSlice
{
    /**
     * @param list<T> $items
     */
    private function __construct(
        public array $items,
        public int $page,
        public int $totalPages,
        public int $total,
    ) {
    }

    /**
     * @template U
     * @param list<U> $all
     * @return self<U>
     */
    public static function of(array $all, int $page, int $perPage = ScreenEnvelope::MAX_ITEMS_PER_PAGE): self
    {
        $total = count($all);
        $totalPages = max(1, (int) ceil($total / max(1, $perPage)));
        $page = min(max(0, $page), $totalPages - 1);

        return new self(array_slice($all, $page * $perPage, $perPage), $page, $totalPages, $total);
    }

    public function pagination(ScreenRoute $route, string $argument): ?Pagination
    {
        return $this->totalPages > 1 ? new Pagination($this->page, $this->totalPages, $route, $argument) : null;
    }
}
