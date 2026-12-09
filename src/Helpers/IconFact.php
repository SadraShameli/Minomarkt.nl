<?php

declare(strict_types=1);

namespace App\Helpers;

final readonly class IconFact
{
    public function __construct(
        public SvgIcon $icon,
        public string $title,
        public string $text,
    ) {
    }
}
