<?php

declare(strict_types=1);

namespace App\Pages;

use Timber\Image;

final readonly class MenuOrder
{
    /**
     * @param list<Image> $photos
     */
    private function __construct(
        public string $title,
        public string $text,
        public ?PageAction $action,
        public array $photos,
    ) {
    }

    public static function of(?PageBlock $block): ?self
    {
        return $block !== null ? new self($block->text('title'), $block->html('description'), PageAction::fromFields($block), MenuPhotos::Order->of($block)) : null;
    }
}
