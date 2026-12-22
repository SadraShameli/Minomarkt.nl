<?php

declare(strict_types=1);

namespace App\Pages;

use Timber\Image;

final readonly class PageGallery
{
    /**
     * @param list<Image> $photos
     */
    private function __construct(
        public string $title,
        public string $text,
        public array $photos,
    ) {
    }

    public static function of(?PageBlock $block): ?self
    {
        $photos = $block?->images('images') ?? [];

        return $block === null || $photos === [] ? null : new self($block->text('title'), $block->text('description'), $photos);
    }
}
