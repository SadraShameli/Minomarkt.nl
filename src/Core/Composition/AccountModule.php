<?php

declare(strict_types=1);

namespace App\Core\Composition;

use App\ThirdParty\Account\AccountController;
use App\ThirdParty\Account\AccountRegistry;
use App\ThirdParty\Account\Sections\AccountEditSection;
use App\ThirdParty\Account\Sections\AddressSection;
use App\ThirdParty\Account\Sections\DashboardSection;
use App\ThirdParty\Account\Sections\LoyaltySection;
use App\ThirdParty\Account\Sections\OrderDetailSection;
use App\ThirdParty\Account\Sections\OrdersSection;
use App\ThirdParty\Account\Sections\PreferencesSection;
use App\ThirdParty\Account\Sections\WishlistSection;

final class AccountModule extends Module
{
    public function boot(): void
    {
        $registry = new AccountRegistry();
        $registry->register(new DashboardSection());
        $registry->register(new OrdersSection());
        $registry->register(new OrderDetailSection());
        $registry->register(new AddressSection());
        $registry->register(new PreferencesSection());
        $registry->register(new LoyaltySection());
        $registry->register(new WishlistSection());
        $registry->register(new AccountEditSection());

        new AccountController($registry);
    }
}
