<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Order\OrderQuery;
use App\ThirdParty\Notifications\Sms\PhoneNumber;

final class CouponLimitPerPerson implements Bootable
{
    private const string WOOCOMMERCE_LIMIT = 'woocommerce_coupon_get_usage_limit_per_user';

    public function boot(): void
    {
        add_filter('woocommerce_checkout_posted_data', [$this, 'leaveNamelessGuests'], PHP_INT_MAX);
        add_action('woocommerce_after_checkout_validation', [$this, 'validate'], 20, 2);
    }

    /**
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public function leaveNamelessGuests(array $data): array
    {
        if (!is_user_logged_in() && ($data['billing_email'] ?? '') === '') {
            add_filter(self::WOOCOMMERCE_LIMIT, '__return_zero');
        }

        return $data;
    }

    /**
     * @param array<string, mixed> $data
     */
    public function validate(array $data, \WP_Error $errors): void
    {
        $cart = WC()->cart;
        if (!$cart instanceof \WC_Cart) {
            return;
        }

        $email = is_string($data['billing_email'] ?? null) ? sanitize_email($data['billing_email']) : '';
        $phone = is_string($data['billing_phone'] ?? null) ? PhoneNumber::fromInput($data['billing_phone']) : null;
        foreach ($cart->get_applied_coupons() as $code) {
            $coupon = new \WC_Coupon((string) $code);
            $limit = $coupon->get_usage_limit_per_user('edit');
            if ($limit > 0 && self::uses($coupon->get_code(), $email, get_current_user_id(), $phone) >= $limit) {
                $errors->add(
                    'coupon_usage_limit',
                    (string) $coupon->get_coupon_error(\WC_Coupon::E_WC_COUPON_USAGE_LIMIT_REACHED),
                    CheckoutRejection::CouponUsageLimit->noticeData(),
                );
            }
        }
    }

    public static function uses(string $code, string $email, int $customerId, ?PhoneNumber $phone): int
    {
        $code = wc_format_coupon_code($code);
        $orderIds = [
            ...OrderQuery::idsOfPerson($email, $customerId, $phone, OrderQuery::paidStatuses()),
            ...array_diff(OrderQuery::idsOfPerson($email, $customerId, $phone, OrderQuery::unpaidStatuses()), [CheckoutResumption::awaitingOrderId()]),
        ];

        return count(array_filter(array_unique($orderIds), static function (int $orderId) use ($code): bool {
            $order = wc_get_order($orderId);

            return $order instanceof \WC_Order && in_array($code, array_map(wc_format_coupon_code(...), $order->get_coupon_codes()), true);
        }));
    }
}
