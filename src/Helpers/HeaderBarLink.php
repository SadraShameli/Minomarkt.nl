<?php

declare(strict_types=1);

namespace App\Helpers;

use Timber\Image;

final readonly class HeaderBarLink
{
    public function __construct(
        public string $title,
        public string $url,
        public string $target,
        public bool $current,
        public ?Image $photo,
    ) {
    }

    public static function fromCard(NavigationCard $card): self
    {
        return new self($card->title, $card->link, $card->target, $card->current, $card->image);
    }
}
