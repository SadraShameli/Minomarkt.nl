<?php

declare(strict_types=1);

namespace App\Customer;

final class EmailAddress
{
    public const int LONGEST = 100;

    public static function isTooLong(string $email): bool
    {
        return mb_strlen($email) > self::LONGEST;
    }

    public static function tooLongMessage(): string
    {
        return sprintf(__('Dit e-mailadres is te lang. Gebruik een adres van hoogstens %d tekens.', 'minomarkt'), self::LONGEST);
    }
}
