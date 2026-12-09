<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

enum SelectionType: string
{
    case Single = 'single';
    case Multi = 'multi';

    public static function fromValue(string $value): self
    {
        return self::tryFrom($value) ?? self::Single;
    }
}
