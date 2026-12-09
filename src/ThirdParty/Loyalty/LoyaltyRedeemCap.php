<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Core\Config\Section\LoyaltyOptions;

final class LoyaltyRedeemCap
{
    private const TOLERANCE = 0.005;

    public static function capFor(\WC_Cart|\WC_Order|null $target, LoyaltyOptions $config): ?float
    {
        return $config->maxRedeemMode()->cap($config->maxRedeemValue(), self::baseFor($target));
    }

    public static function allows(float $amount, \WC_Cart|\WC_Order|null $target, LoyaltyOptions $config): bool
    {
        $cap = self::capFor($target, $config);

        return $cap === null || $amount <= $cap + self::TOLERANCE;
    }

    private static function baseFor(\WC_Cart|\WC_Order|null $target): float
    {
        if ($target instanceof \WC_Cart) {
            return (float) $target->get_subtotal() + (float) $target->get_subtotal_tax();
        }

        if ($target === null) {
            return 0.0;
        }

        $tax = 0.0;
        foreach ($target->get_items() as $item) {
            if ($item instanceof \WC_Order_Item_Product) {
                $tax += (float) $item->get_subtotal_tax();
            }
        }

        return (float) $target->get_subtotal() + $tax;
    }
}
