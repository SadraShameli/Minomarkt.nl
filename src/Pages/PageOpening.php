<?php

declare(strict_types=1);

namespace App\Pages;

use Timber\Image;

final readonly class PageOpening
{
    /**
     * @param list<PageAction> $actions
     */
    private function __construct(
        public string $title,
        public string $text,
        public ?Image $photo,
        public array $actions,
    ) {
    }

    public static function plain(string $title, string $text = '', ?Image $photo = null): self
    {
        return new self($title, $text, $photo, []);
    }

    public static function of(?PageBlock $hero, \WP_Post $page): self
    {
        $title = $hero?->text('title') ?? '';

        return new self(
            $title !== '' ? $title : get_the_title($page),
            $hero?->text('description') ?? '',
            $hero?->image('image'),
            PageAction::listOf($hero),
        );
    }
}
