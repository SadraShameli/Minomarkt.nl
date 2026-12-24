<?php

declare(strict_types=1);

namespace App\Helpers;

use Timber\MenuItem;

final readonly class FooterLink
{
    private function __construct(
        public string $title,
        public string $url,
        public string $target,
    ) {
    }

    public static function fromMenuItem(MenuItem $item): self
    {
        return new self(
            title: (string) $item->title(),
            url: (string) $item->link(),
            target: (string) $item->target(),
        );
    }
}
