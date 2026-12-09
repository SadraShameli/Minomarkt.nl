<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final class LoyaltyDiscountAmount
{
    public static function fromOrderItem(\WC_Order_Item_Coupon $item): float
    {
        return (float) $item->get_discount() + (float) $item->get_discount_tax();
    }

    public static function totalForOrder(\WC_Order $order): float
    {
        $total = 0.0;
        foreach ($order->get_items('coupon') as $item) {
            if ($item instanceof \WC_Order_Item_Coupon && self::isMinoCouponItem($item)) {
                $total += self::fromOrderItem($item);
            }
        }

        return $total;
    }

    public static function pointsForAmount(float $discountIncTax, float $pointValue): int
    {
        if ($discountIncTax <= 0.0 || $pointValue <= 0.0) {
            return 0;
        }

        return (int) ceil(round($discountIncTax / $pointValue, 6));
    }

    public static function pointsForOrder(\WC_Order $order, float $pointValue): int
    {
        return self::pointsForAmount(self::totalForOrder($order), $pointValue);
    }

    public static function isMinoCouponItem(\WC_Order_Item_Coupon $item): bool
    {
        return LoyaltyCouponCode::fromCode((string) $item->get_code()) !== null;
    }
}
