<?php

declare(strict_types=1);

namespace App\Helpers;

use App\ThirdParty\Loyalty\LoyaltyCouponCode;
use App\ThirdParty\Loyalty\LoyaltyDiscountAmount;

final readonly class CouponView
{
    public function __construct(
        public string $code,
        public string $label,
        public string $discountHtml,
    ) {
    }

    public static function labelFor(string $code): string
    {
        return LoyaltyCouponCode::fromCode($code) !== null
            ? __('Mino Punten', 'minomarkt')
            : sprintf(__('Kortingscode %s', 'minomarkt'), strtoupper($code));
    }

    /**
     * @return array<int, self>
     */
    public static function fromCart(\WC_Cart $cart): array
    {
        $views = [];
        foreach ($cart->get_applied_coupons() as $code) {
            $discount = (float) $cart->get_coupon_discount_amount($code, !$cart->display_prices_including_tax());
            $views[] = new self(strtolower($code), self::labelFor($code), (string) wc_price(-$discount));
        }

        return $views;
    }

    public static function cartDiscountTotal(\WC_Cart $cart): float
    {
        $total = (float) $cart->get_discount_total();

        return $cart->display_prices_including_tax() ? $total + (float) $cart->get_discount_tax() : $total;
    }

    /**
     * @return array<int, self>
     */
    public static function fromOrder(\WC_Order $order): array
    {
        $views = [];
        foreach ($order->get_items('coupon') as $item) {
            if (!$item instanceof \WC_Order_Item_Coupon) {
                continue;
            }
            $discount = LoyaltyDiscountAmount::isMinoCouponItem($item)
                ? LoyaltyDiscountAmount::fromOrderItem($item)
                : (float) $item->get_discount() + (TaxDisplay::ordersIncludeTax() ? (float) $item->get_discount_tax() : 0.0);
            $views[] = new self(strtolower($item->get_code()), self::labelFor($item->get_code()), (string) wc_price(-$discount, ['currency' => $order->get_currency()]));
        }

        return $views;
    }

    /**
     * @return array{code: string, label: string, discountHtml: string}
     */
    public function toArray(): array
    {
        return ['code' => $this->code, 'label' => $this->label, 'discountHtml' => $this->discountHtml];
    }
}
