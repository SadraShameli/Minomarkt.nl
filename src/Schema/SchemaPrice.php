<?php

declare(strict_types=1);

namespace App\Schema;

final class SchemaPrice
{
    public static function format(float $price): string
    {
        return number_format($price, wc_get_price_decimals(), '.', '');
    }
}
