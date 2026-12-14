<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Order\OrderQuery;
use App\ThirdParty\Notifications\Sms\PhoneNumber;

final class GuestCouponLimit implements Bootable
{
    public function boot(): void
    {
        add_action('woocommerce_after_checkout_validation', [$this, 'validate'], 20, 2);
    }

    /**
     * @param array<string, mixed> $data
     */
    public function validate(array $data, \WP_Error $errors): void
    {
        $email = is_string($data['billing_email'] ?? null) ? trim($data['billing_email']) : '';
        $phone = is_string($data['billing_phone'] ?? null) ? PhoneNumber::fromInput($data['billing_phone']) : null;
        $cart = WC()->cart;
        if (is_user_logged_in() || $email !== '' || $phone === null || !$cart instanceof \WC_Cart) {
            return;
        }

        foreach ($cart->get_applied_coupons() as $code) {
            $coupon = new \WC_Coupon((string) $code);
            $limit = $coupon->get_usage_limit_per_user();
            if ($limit > 0 && self::usesByPhone($coupon, $phone) >= $limit) {
                $errors->add(
                    'coupon_usage_limit',
                    (string) $coupon->get_coupon_error(\WC_Coupon::E_WC_COUPON_USAGE_LIMIT_REACHED),
                    CheckoutRejection::CouponUsageLimit->noticeData(),
                );
            }
        }
    }

    private static function usesByPhone(\WC_Coupon $coupon, PhoneNumber $phone): int
    {
        $code = wc_format_coupon_code($coupon->get_code());
        $uses = 0;
        foreach (OrderQuery::idsWithPhone($phone, OrderQuery::paidStatuses()) as $orderId) {
            $order = wc_get_order($orderId);
            if ($order instanceof \WC_Order && in_array($code, array_map('wc_format_coupon_code', $order->get_coupon_codes()), true)) {
                $uses++;
            }
        }

        return $uses;
    }
}
