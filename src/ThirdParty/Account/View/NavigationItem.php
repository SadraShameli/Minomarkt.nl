<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class NavigationItem
{
    public function __construct(
        public NavigationLabel $label,
        public string $icon,
        public string $url,
        public bool $isActive,
        public bool $isCurrentPage,
    ) {
    }
}
