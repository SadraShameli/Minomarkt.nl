<?php

declare(strict_types=1);

namespace App\Search;

final readonly class SearchQuery
{
    /**
     * @param list<string> $postTypes
     */
    public function __construct(
        public string $keyword,
        public array $postTypes,
    ) {
    }
}
