<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class PageLink
{
    public function __construct(
        public string $title,
        public string $url,
        public string $target = '',
    ) {
    }
}
