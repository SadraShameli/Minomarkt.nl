<?php

declare(strict_types=1);

namespace App\Core;

final class ClosedShopUpdates implements Bootable
{
    public function boot(): void
    {
        add_filter('automatic_updater_disabled', [$this, 'waitUntilOpen']);
    }

    public function waitUntilOpen(bool $isDisabled): bool
    {
        return $isDisabled || wp_is_maintenance_mode();
    }
}
