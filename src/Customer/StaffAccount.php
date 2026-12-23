<?php

declare(strict_types=1);

namespace App\Customer;

final class StaffAccount
{
    private const array CAPABILITIES = ['edit_posts', 'manage_woocommerce'];

    public static function is(\WP_User $user): bool
    {
        return array_any(self::CAPABILITIES, static fn (string $capability): bool => user_can($user, $capability));
    }
}
