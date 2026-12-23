<?php

declare(strict_types=1);

namespace App\Pages;

final readonly class NoticeFace
{
    public function __construct(
        public string $title,
        public string $text,
        public Drawing $drawing,
    ) {
    }
}
