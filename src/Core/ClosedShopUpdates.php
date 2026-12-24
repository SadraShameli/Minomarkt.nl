<?php

declare(strict_types=1);

namespace App\Core;

final class ClosedShopUpdates implements Bootable
{
    private const string CLOSED_FILE = '.maintenance';

    private const int LONGEST_UPDATE_SECONDS = 600;

    public function boot(): void
    {
        add_filter('automatic_updater_disabled', [$this, 'waitUntilOpen']);
    }

    public function waitUntilOpen(bool $isDisabled): bool
    {
        return $isDisabled || $this->isClosed();
    }

    private function isClosed(): bool
    {
        $upgrading = 0;
        if (is_file(ABSPATH . self::CLOSED_FILE)) {
            include ABSPATH . self::CLOSED_FILE;
        }

        return time() - $upgrading < self::LONGEST_UPDATE_SECONDS;
    }
}
