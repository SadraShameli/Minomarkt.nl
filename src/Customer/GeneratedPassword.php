<?php

declare(strict_types=1);

namespace App\Customer;

final class GeneratedPassword
{
    private const string FIELD = 'default_password_nag';

    public static function isPending(int $userId): bool
    {
        return $userId > 0 && (bool) get_user_option(self::FIELD, $userId);
    }

    public static function record(int $userId): void
    {
        if ($userId <= 0) {
            throw new PasswordStateUnavailable($userId);
        }
        update_user_option($userId, self::FIELD, true, true);
        if (!self::isPending($userId)) {
            throw new PasswordStateUnavailable($userId);
        }
    }
}
