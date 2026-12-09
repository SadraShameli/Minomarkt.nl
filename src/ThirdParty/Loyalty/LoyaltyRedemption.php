<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;

final class LoyaltyRedemption implements Bootable
{
    public function __construct(private readonly OptionsRepository $options = new OptionsRepository())
    {
    }

    public function boot(): void
    {
        add_filter('woocommerce_get_shop_coupon_data', [$this, 'virtualCoupon'], 10, 2);
    }

    public function virtualCoupon(mixed $data, string $code): mixed
    {
        if (LoyaltyCouponCode::fromCode($code)?->belongsTo(get_current_user_id()) !== true) {
            return $data;
        }

        $amount = $this->redeemableValue();
        if ($amount <= 0) {
            return $data;
        }

        return [
            'discount_type' => 'fixed_cart',
            'amount' => $amount,
            'individual_use' => false,
        ];
    }

    public function redeemableValue(): float
    {
        if (!is_user_logged_in()) {
            return 0.0;
        }

        $config = $this->options->loyalty();
        if (!$config->isEnabled() || $config->pointValue() <= 0) {
            return 0.0;
        }

        $balance = LoyaltyAccount::loadFor(get_current_user_id())->balance();
        if ($balance < $config->minRedeemPoints()) {
            return 0.0;
        }

        $value = $balance * $config->pointValue();
        $cart = function_exists('WC') ? WC()->cart : null;
        $cap = LoyaltyRedeemCap::capFor($cart instanceof \WC_Cart ? $cart : null, $config);
        if ($cap !== null) {
            $value = min($value, $cap);
        }

        return floor(round($value * 100, 6)) / 100;
    }
}
