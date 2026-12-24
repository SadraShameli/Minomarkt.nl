<?php

declare(strict_types=1);

namespace App\Core\Config;

enum ShopSwitch: string
{
    case On = 'yes';
    case Off = 'no';

    public static function isOn(string $option): bool
    {
        return get_option($option) === self::On->value;
    }
}
