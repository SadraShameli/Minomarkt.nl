<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class WelcomeBenefit
{
    private function __construct(
        public string $text,
        public ?Drawing $drawing,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listOf(PageBlock $block): array
    {
        $texts = array_filter(array_map(static fn (PageRow $row): string => $row->text('text'), $block->rows('benefits')));

        return array_values(array_map(static fn (string $text): self => new self($text, Drawing::forBenefit($text)), $texts));
    }
}
