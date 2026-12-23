<?php

declare(strict_types=1);

namespace App\Customer;

final class ConfirmedEmail
{
    private const string FIELD = 'mino_confirmed_email';

    public static function record(int $userId, string $email): void
    {
        update_user_meta($userId, self::FIELD, strtolower($email));
    }

    public static function isCurrent(int $userId): bool
    {
        $email = strtolower(Customer::for($userId)?->email() ?? '');

        return $email !== '' && get_user_meta($userId, self::FIELD, true) === $email;
    }
}
