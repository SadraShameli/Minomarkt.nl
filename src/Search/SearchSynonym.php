<?php

declare(strict_types=1);

namespace App\Search;

final readonly class SearchSynonym
{
    /**
     * @param list<string> $found
     */
    public function __construct(
        public string $term,
        public array $found,
    ) {
    }

    public function id(): string
    {
        return sanitize_title($this->term . '-' . implode('-', $this->found));
    }
}
