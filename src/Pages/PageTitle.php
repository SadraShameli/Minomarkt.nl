<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HtmlText;

final readonly class PageTitle
{
    private const int LONGEST_NORMAL_TITLE = 18;

    private const int LONGEST_NORMAL_WORD = 13;

    private const string WORD_BREAKS = '/[\s\-]+/u';

    private const string NARROW_LETTERS = '/[ijl]/iu';

    private const string WIDE_LETTERS = '/[mw]/iu';

    private const string AMOUNT_OF_PEOPLE = '/ voor \d{1,2}(?: \p{L}+)?$/u';

    private const string SOFT_HYPHEN = "\u{00AD}";

    /**
     * @param list<string> $movingWords
     */
    private function __construct(
        public PageTitleSize $size,
        public float $longestWord,
        public float $longestOfTwoLines,
        public array $movingWords,
        public bool $endsWithAmount,
    ) {
    }

    public static function of(string $title, ?string $content = null): self
    {
        $words = preg_split(self::WORD_BREAKS, str_replace(self::SOFT_HYPHEN, '', HtmlText::plain($title)), flags: PREG_SPLIT_NO_EMPTY) ?: [];
        $longestWord = max([1, ...array_map(mb_strlen(...), $words)]);

        $length = mb_strlen(implode(' ', $words));

        return new self(
            size: match (true) {
                $length > self::LONGEST_NORMAL_TITLE, $longestWord > self::LONGEST_NORMAL_WORD => PageTitleSize::Long,
                default => PageTitleSize::Normal,
            },
            longestWord: max([1, ...array_map(self::width(...), $words)]),
            longestOfTwoLines: self::longestOfTwoLines(HtmlText::plain($title)),
            movingWords: $content === null || $content === $title ? self::movingWords($title) : [],
            endsWithAmount: preg_match(self::AMOUNT_OF_PEOPLE, HtmlText::plain($title)) === 1,
        );
    }

    private static function longestOfTwoLines(string $title): float
    {
        $words = explode(' ', $title);
        $splits = array_map(
            static fn (int $count): float => max(
                self::width(implode(' ', array_slice($words, 0, $count))),
                self::width(implode(' ', array_slice($words, $count))),
            ),
            range(1, count($words)),
        );

        return max(1, min($splits));
    }

    private static function width(string $word): float
    {
        return mb_strlen($word)
            - 0.5 * (int) preg_match_all(self::NARROW_LETTERS, $word)
            + 0.75 * (int) preg_match_all(self::WIDE_LETTERS, $word);
    }

    /**
     * @return list<string>
     */
    private static function movingWords(string $title): array
    {
        $isPlain = strip_tags($title) === $title && !str_contains(HtmlText::plain($title), self::SOFT_HYPHEN);

        $joined = preg_replace_callback(
            self::AMOUNT_OF_PEOPLE,
            static fn (array $match): string => ' ' . str_replace(' ', "\u{00A0}", ltrim($match[0])),
            HtmlText::plain($title),
        );

        return $isPlain ? (preg_split('/[ \n\t]+/', (string) $joined, flags: PREG_SPLIT_NO_EMPTY) ?: []) : [];
    }
}
