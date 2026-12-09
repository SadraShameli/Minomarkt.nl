<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum ExpiryMode: string
{
    case Never = 'never';
    case Rolling = 'rolling';
    case Inactivity = 'inactivity';

    public static function fromValue(string $value): self
    {
        return self::tryFrom($value) ?? self::Never;
    }
}
