<?php

declare(strict_types=1);

namespace App\Pages;

use Timber\Image;

final readonly class PageItem
{
    public const string PHOTO = 'photo';

    private function __construct(
        public string $title,
        public string $text,
        public ?PageAction $action,
        public ?Drawing $drawing,
        public ?Image $photo,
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
            $row->image(self::PHOTO),
        ), $block->rows('icons'));
    }
}
