<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class SearchNotice
{
    public function __construct(
        public string $title,
        public string $text = '',
    ) {
    }
}
