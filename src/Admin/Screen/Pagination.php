<?php

declare(strict_types=1);

namespace App\Admin\Screen;

final readonly class Pagination
{
    public function __construct(
        public int $page,
        public int $totalPages,
        public ScreenRoute $route,
        public string $argument,
    ) {
    }

    public function hasPrevious(): bool
    {
        return $this->page > 0;
    }

    public function hasNext(): bool
    {
        return $this->page + 1 < $this->totalPages;
    }

    public function isPaged(): bool
    {
        return $this->totalPages > 1;
    }
}
