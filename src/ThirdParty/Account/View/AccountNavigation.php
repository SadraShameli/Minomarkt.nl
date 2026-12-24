<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class AccountNavigation
{
    /**
     * @param list<NavigationItem> $items
     * @param list<NavigationItem> $tabs
     */
    public function __construct(
        public array $items,
        public array $tabs,
        public string $logoutUrl,
    ) {
    }
}
