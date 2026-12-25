<?php

declare(strict_types=1);

namespace App\Search;

final readonly class SearchQuery
{
    private const int LONGEST_KEYWORD = 100;

    private const int LONGEST_WORD = 30;

    /**
     * @param list<string> $postTypes
     */
    public function __construct(
        public string $keyword,
        public array $postTypes,
    ) {
    }

    public function hasWords(): bool
    {
        return preg_match('/[\p{L}\p{N}]/u', $this->keyword) === 1;
    }

    public function isTooLongForFuzzyMatching(): bool
    {
        return mb_strlen($this->keyword) > self::LONGEST_KEYWORD
            || array_any(
                preg_split('/\s+/u', $this->keyword) ?: [],
                static fn (string $word): bool => mb_strlen($word) > self::LONGEST_WORD,
            );
    }
}
