<?php

declare(strict_types=1);

namespace App\Search;

final readonly class SearchSynonym
{
    public function __construct(
        public string $term,
        public string $synonym,
    ) {
    }

    public function id(): string
    {
        return $this->term . '-' . $this->synonym;
    }
}
