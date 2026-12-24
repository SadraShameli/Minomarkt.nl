<?php

declare(strict_types=1);

namespace App\ThirdParty\Mollie;

use App\Admin\Interaction\SystemScreens;
use App\Admin\Screen\PlainText;
use App\Core\Bootable;
use App\Helpers\DatabaseLock;
use App\Helpers\DatabaseLockScope;
use App\Helpers\DeferredSideEffects;
use App\Order\Order;
use App\Order\OrderHook;
use App\Order\OrderMeta;
use App\Order\OrderStatus;
use App\ThirdParty\Notifications\Chat\ChatTopic;
use App\ThirdParty\Notifications\Chat\StaffAlerts;

final readonly class UnclaimedPayment implements Bootable
{
    public function __construct(private MolliePaymentReader $payments = new MolliePaymentReader())
    {
    }

    public function boot(): void
    {
        add_filter('rest_request_after_callbacks', [$this, 'afterWebhook'], 10, 3);
    }

    /**
     * @param array<string, mixed> $handler
     */
    public function afterWebhook(mixed $response, array $handler, \WP_REST_Request $request): mixed
    {
        $paymentId = MollieWebhook::paymentId($request);
        if ($paymentId !== '' && $response instanceof \WP_REST_Response && $response->get_status() === \WP_Http::OK) {
            try {
                $this->claim($paymentId);
            } catch (PaymentUnreadable $failure) {
                error_log('[Mino Mollie] ' . $failure->getMessage());

                return new \WP_REST_Response(null, \WP_Http::SERVICE_UNAVAILABLE);
            }
        }

        return $response;
    }

    /**
     * @throws PaymentUnreadable
     */
    private function claim(string $paymentId): void
    {
        $known = wc_get_orders(['transaction_id' => $paymentId, 'limit' => 1]);
        $order = is_array($known) ? ($known[0] ?? null) : null;
        if ($order instanceof \WC_Order && Order::from($order)->isPaid()) {
            return;
        }

        $payment = $this->payments->find($paymentId);
        if ($payment === null || !$payment->isPaid() || !wc_get_order($payment->orderId) instanceof \WC_Order) {
            return;
        }

        DatabaseLock::run(
            DatabaseLockScope::OnlinePayment,
            (string) $payment->orderId,
            fn () => $this->settle(Order::requireFresh($payment->orderId), $payment),
            static fn () => throw new PaymentUnreadable(sprintf('Payment %s for order %d waits for another request', $payment->id, $payment->orderId)),
        );
    }

    private function settle(Order $order, MolliePayment $payment): void
    {
        $wc = $order->wc();
        $belongsToOrder = $wc->get_transaction_id() === $payment->id && $payment->covers($wc);
        if (($belongsToOrder && ($order->isPaid() || MollieGateway::handles($wc))) || in_array($payment->id, self::reported($wc), true)) {
            return;
        }

        $gateway = MollieGateway::creating($wc);
        $isUnpaidCashOrder = !$order->isPaid() && !MollieGateway::handles($wc) && $wc->has_status(OrderStatus::activeValues());
        if ($gateway !== null && $isUnpaidCashOrder && $payment->covers($wc)) {
            $this->record($order, $payment, $gateway);

            return;
        }

        $this->tellStaff($order, $payment, __('Online betaling controleren', 'minomarkt'), sprintf(
            __('Let op: er is online betaald (%1$s, %2$s), maar deze bestelling is al betaald, is geannuleerd of heeft een ander bedrag. Controleer dit in Mollie en betaal zo nodig terug.', 'minomarkt'),
            PlainText::price($payment->amount, $payment->currency),
            $payment->id,
        ));
    }

    private function record(Order $order, MolliePayment $payment, \WC_Payment_Gateway $gateway): void
    {
        $wc = $order->wc();
        $wc->set_payment_method($gateway);
        $wc->set_transaction_id($payment->id);
        $wc->set_date_paid(time());
        $wc->update_meta_data(MollieOrderMeta::Settled->value, '1');

        $this->tellStaff($order, $payment, __('Al online betaald', 'minomarkt'), sprintf(
            __('Let op: deze klant koos contant, maar heeft daarna toch online betaald (%1$s, %2$s). Laat niet nog een keer betalen, ook als de bon contant zegt.', 'minomarkt'),
            PlainText::price($payment->amount, $payment->currency),
            $payment->id,
        ));
        do_action(OrderHook::CARD_STALE->value, $order->id());
    }

    private function tellStaff(Order $order, MolliePayment $payment, string $title, string $text): void
    {
        $wc = $order->wc();
        $wc->update_meta_data(OrderMeta::REPORTED_PAYMENTS->value, [...self::reported($wc), $payment->id]);
        $wc->save();
        $wc->add_order_note($text);
        $order->markStaffNote();

        DeferredSideEffects::run(static function () use ($order, $title, $text): void {
            if (!StaffAlerts::broadcast(SystemScreens::orderAlert($order, $title, $text), ChatTopic::Alerts)) {
                error_log(sprintf('[Mino Mollie] order=%s: no staff chat received the alert', $order->number()));
            }
        });
    }

    /**
     * @return list<string>
     */
    private static function reported(\WC_Order $order): array
    {
        $reported = $order->get_meta(OrderMeta::REPORTED_PAYMENTS->value);

        return is_array($reported) ? array_values(array_filter($reported, is_string(...))) : [];
    }
}
