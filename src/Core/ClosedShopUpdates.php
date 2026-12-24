<?php

declare(strict_types=1);

namespace App\Core;

final class ClosedShopUpdates implements Bootable
{
    private const string CLOSED_FILE = '.maintenance';

    public function boot(): void
    {
        add_filter('automatic_updater_disabled', [$this, 'waitUntilOpen']);
    }

    public function waitUntilOpen(bool $isDisabled): bool
    {
        return $isDisabled || is_file(ABSPATH . self::CLOSED_FILE);
    }
}
