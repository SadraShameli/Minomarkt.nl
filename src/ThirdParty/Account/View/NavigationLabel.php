<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class NavigationLabel
{
    public function __construct(
        public string $text,
        public string $desktopPrefix = '',
    ) {
    }
}
