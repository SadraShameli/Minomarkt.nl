<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

final readonly class MenuSize
{
    public function __construct(
        public string $slug,
        public string $label,
        public string $price,
    ) {
    }
}
