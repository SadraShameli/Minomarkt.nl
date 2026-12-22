<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class PageItem
{
    private function __construct(
        public string $title,
        public string $text,
        public ?PageAction $action,
        public ?Drawing $drawing,
    ) {
    }

    /**
     * @return list<self>
     */
    public static function listOf(PageBlock $block): array
    {
        return array_map(static fn (PageRow $row): self => new self(
            $row->text('title'),
            $row->html('content'),
            PageAction::fromFields($row),
            Drawing::forIcon($row->text('icon')),
        ), $block->rows('icons'));
    }
}
