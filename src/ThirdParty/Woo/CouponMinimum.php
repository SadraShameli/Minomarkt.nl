<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

final readonly class CouponMinimum
{
    public static function isMissedBy(?\WC_Cart $cart, \WC_Coupon $coupon): bool
    {
        return $cart !== null && (float) $coupon->get_minimum_amount() > (float) $cart->get_displayed_subtotal();
    }
}
