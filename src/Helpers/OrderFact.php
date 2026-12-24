<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Pages\PageLink;

final readonly class OrderFact
{
    public function __construct(
        public string $icon,
        public string $text,
        public ?PageLink $link = null,
    ) {
    }
}
