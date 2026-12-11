<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\Bootable;
use App\Order\OrderHook;

final class Ga4OrderReporter implements Bootable
{
    private const string SENT = '1';

    public function __construct(
        private readonly MeasurementProtocolClient $client = new MeasurementProtocolClient(),
    ) {
    }

    public function boot(): void
    {
        add_action('woocommerce_checkout_order_processed', [$this, 'reportPlaced'], 20);
        add_action(OrderHook::STATUS_PICKED_UP->value, [$this, 'reportPickedUp'], 40, 2);
    }

    public function reportPlaced(int $orderId): void
    {
        $this->report($orderId, Ga4Event::OrderPlaced);
    }

    public function reportPickedUp(int $orderId, ?\WC_Order $order = null): void
    {
        $this->report($orderId, Ga4Event::Purchase, $order);
    }

    private function report(int $orderId, Ga4Event $event, ?\WC_Order $order = null): void
    {
        $order = $order instanceof \WC_Order ? $order : wc_get_order($orderId);
        $credentials = Ga4Credentials::fromConstants();
        if (!$order instanceof \WC_Order || $credentials === null) {
            return;
        }

        $clientId = (string) $order->get_meta(AnalyticsOrderMeta::CLIENT_ID->value);
        $sentFlag = AnalyticsOrderMeta::sentFlag($event);
        if ($clientId === '' || $order->get_meta(AnalyticsOrderMeta::CONSENT_GRANTED->value) !== self::SENT || $order->get_meta($sentFlag->value) === self::SENT) {
            return;
        }

        $order->update_meta_data($sentFlag->value, self::SENT);
        $order->save_meta_data();

        $sent = $this->client->send($credentials, new Ga4Hit(
            event: $event,
            clientId: $clientId,
            sessionId: (string) $order->get_meta(AnalyticsOrderMeta::SESSION_ID->value),
            transactionId: (string) $order->get_order_number(),
            currency: $order->get_currency(),
            value: round((float) $order->get_total(), wc_get_price_decimals()),
            paymentType: $order->get_payment_method(),
            items: Ga4Items::fromOrder($order),
        ));

        if (!$sent) {
            $order->delete_meta_data($sentFlag->value);
            $order->save_meta_data();
        }
    }
}
