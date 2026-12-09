<?php

declare(strict_types=1);

namespace App\Search;

interface SearchEngine
{
    public function isAvailable(): bool;

    /**
     * @return list<int>
     */
    public function matchingPostIds(SearchQuery $query): array;
}
