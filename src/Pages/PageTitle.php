<?php

declare(strict_types=1);

namespace App\Pages;

use App\Helpers\HtmlText;

final readonly class PageTitle
{
    private const int LONGEST_NORMAL_TITLE = 18;

    private const int LONGEST_NORMAL_WORD = 13;

    private const int LONGEST_LONG_TITLE = 40;

    private const string WORD_BREAKS = '/[\s\-]+/u';

    private const string SOFT_HYPHEN = "\u{00AD}";

    private function __construct(
        public PageTitleSize $size,
        public int $longestWord,
    ) {
    }

    public static function of(string $title): self
    {
        $words = preg_split(self::WORD_BREAKS, str_replace(self::SOFT_HYPHEN, '', HtmlText::plain($title)), flags: PREG_SPLIT_NO_EMPTY) ?: [];
        $longestWord = max([1, ...array_map(mb_strlen(...), $words)]);

        $length = mb_strlen(implode(' ', $words));

        return new self(
            size: match (true) {
                $length > self::LONGEST_LONG_TITLE => PageTitleSize::Longest,
                $length > self::LONGEST_NORMAL_TITLE, $longestWord > self::LONGEST_NORMAL_WORD => PageTitleSize::Long,
                default => PageTitleSize::Normal,
            },
            longestWord: $longestWord,
        );
    }
}
