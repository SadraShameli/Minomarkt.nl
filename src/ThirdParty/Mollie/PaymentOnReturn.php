<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

use App\Core\Bootable;
use App\Order\Order;

final readonly class PaymentOnReturn implements Bootable
{
    private const int BEFORE_CART_IS_CLEARED = 5;

    public function __construct(private MolliePaymentReader $payments = new MolliePaymentReader())
    {
    }

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'settle'], self::BEFORE_CART_IS_CLEARED);
    }

    public function settle(): void
    {
        if (!is_order_received_page()) {
            return;
        }

        $order = wc_get_order(absint(get_query_var('order-received')));
        $key = $_GET['key'] ?? null;
        if (
            !$order instanceof \WC_Order
            || Order::from($order)->isPaid()
            || !Order::from($order)->isViewableBy(is_string($key) ? sanitize_text_field(wp_unslash($key)) : '', get_current_user_id())
        ) {
            return;
        }

        $paymentId = $order->get_meta(MollieOrderMeta::PaymentId->value);
        if (is_string($paymentId) && $paymentId !== '' && $this->isPaid($paymentId)) {
            MollieWebhook::deliver($paymentId);
        }
    }

    private function isPaid(string $paymentId): bool
    {
        try {
            return $this->payments->find($paymentId)?->isPaid() === true;
        } catch (PaymentUnreadable $failure) {
            error_log('[Mino Mollie] ' . $failure->getMessage());

            return false;
        }
    }
}
