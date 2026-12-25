<?php

declare(strict_types=1);

namespace App\Missing;

use App\Pages\SearchCategory;

final readonly class MissingCategories
{
    /**
     * @param non-empty-list<SearchCategory> $cards
     */
    public function __construct(
        public string $title,
        public string $url,
        public string $overviewLabel,
        public array $cards,
    ) {
    }
}
