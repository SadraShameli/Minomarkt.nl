<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

enum PlainAnswer: string
{
    case None = 'geen';
    case Yes = 'ja';
    case No = 'nee';

    public static function isGivenIn(string $value): bool
    {
        return self::tryFrom(mb_strtolower(trim($value))) !== null;
    }
}
