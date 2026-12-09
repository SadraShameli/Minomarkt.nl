<?php

declare(strict_types=1);

namespace App\Product;

final class ProductSettings
{
    public const FIELD_LOW_STOCK_THRESHOLD = 'low_stock_threshold';

    public static function lowStockThreshold(): int
    {
        $options = self::options();

        return isset($options[self::FIELD_LOW_STOCK_THRESHOLD])
            ? (int) $options[self::FIELD_LOW_STOCK_THRESHOLD]
            : 5;
    }

    /**
     * @return array<string, mixed>
     */
    private static function options(): array
    {
        $options = get_field('product', 'option');

        return is_array($options) ? $options : [];
    }
}
