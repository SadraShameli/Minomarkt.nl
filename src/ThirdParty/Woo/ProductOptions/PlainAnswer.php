<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

enum PlainAnswer: string
{
    case None = 'geen';
    case Yes = 'ja';
    case No = 'nee';

    public static function in(string $value): ?self
    {
        return self::tryFrom(mb_strtolower(trim($value)));
    }
}
