<?php

declare(strict_types=1);

namespace App\Listing;

final readonly class SearchWords
{
    private const int MOST_WORDS = 6;

    private const int SHORTEST_WORD = 2;

    /**
     * @param list<string> $words
     */
    private function __construct(public array $words)
    {
    }

    public static function of(string $search): self
    {
        $words = preg_split('/[\s#]+/u', self::plain($search), -1, PREG_SPLIT_NO_EMPTY);
        $useful = array_filter(
            $words === false ? [] : $words,
            static fn (string $word): bool => ctype_digit($word) || mb_strlen($word) >= self::SHORTEST_WORD,
        );

        return new self(array_slice(array_values(array_unique($useful)), 0, self::MOST_WORDS));
    }

    public function isNumber(): bool
    {
        return $this->words !== [] && array_all($this->words, static fn (string $word): bool => ctype_digit($word));
    }

    public function isIn(string $text): bool
    {
        $plain = self::plain($text);

        return array_all($this->words, static fn (string $word): bool => str_contains($plain, $word));
    }

    private static function plain(string $text): string
    {
        return str_replace('’', '\'', mb_strtolower(remove_accents($text)));
    }
}
