<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

final class PaymentFailureFallback
{
    private const SESSION_FLAG = '_mino_payment_pessimistic_notice';

    public function __construct()
    {
        add_action('woocommerce_checkout_order_processed', [$this, 'armPessimisticNotice'], 999, 2);
        add_filter('woocommerce_payment_successful_result', [$this, 'disarmOnSuccess'], 1, 2);
    }

    /**
     * @param array<string, mixed> $data
     */
    public function armPessimisticNotice(int $orderId, array $data): void
    {
        if (!wp_doing_ajax()) {
            return;
        }

        $order = wc_get_order($orderId);
        if ($order instanceof \WC_Order && !$order->needs_payment()) {
            return;
        }

        wc_add_notice(
            __('Het is niet gelukt om de betaling te starten. Probeer het opnieuw of kies een andere betaalmethode. Neem contact met ons op als het probleem blijft.', 'minomarkt'),
            'error',
        );

        $session = function_exists('WC') ? WC()->session : null;
        if ($session instanceof \WC_Session) {
            $session->set(self::SESSION_FLAG, true);
        }
    }

    /**
     * @param array<string, mixed>|mixed $result
     * @return array<string, mixed>|mixed
     */
    public function disarmOnSuccess(mixed $result, int $orderId): mixed
    {
        $session = function_exists('WC') ? WC()->session : null;
        if (!$session instanceof \WC_Session || !$session->get(self::SESSION_FLAG)) {
            return $result;
        }

        $notices = wc_get_notices();
        unset($notices['error']);
        wc_set_notices($notices);
        $session->__unset(self::SESSION_FLAG);

        return $result;
    }
}
