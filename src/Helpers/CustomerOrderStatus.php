<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\Order;
use App\Order\OrderStatus;
use App\Order\PaymentOutcome;
use App\ThirdParty\Checkout\OrderPayGuard;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final readonly class CustomerOrderStatus
{
    private function __construct(
        public string $label,
        public string $explanation,
        public string $payUrl,
    ) {
    }

    public static function of(\WC_Order $order): self
    {
        $canPay = OrderPayGuard::canPayAgain($order);
        $isLate = !$canPay && $order->needs_payment();

        return new self(
            self::label($order, $isLate),
            self::explanation($order, $isLate),
            $canPay ? (string) $order->get_checkout_payment_url() : '',
        );
    }

    private static function label(\WC_Order $order, bool $isLate): string
    {
        return match (true) {
            Order::from($order)->isHandedOver() => (string) wc_get_order_status_name(OrderStatus::PICKED_UP->value),
            $order->has_status(WcOrderStatus::FAILED) => PaymentOutcome::Failed->title(),
            $isLate => __('Niet betaald', 'minomarkt'),
            $order->has_status(WcOrderStatus::ON_HOLD) => __('Wachtend op betaling', 'minomarkt'),
            default => Order::from($order)->statusLabel(),
        };
    }

    private static function explanation(\WC_Order $order, bool $isLate): string
    {
        return match (true) {
            $isLate => self::lateExplanation($order),
            $order->has_status(WcOrderStatus::FAILED) => PaymentOutcome::Failed->message(false),
            $order->has_status(WcOrderStatus::ON_HOLD) => __('We verwerken je bestelling zodra de betaling is bevestigd.', 'minomarkt'),
            default => '',
        };
    }

    private static function lateExplanation(\WC_Order $order): string
    {
        $start = Order::from($order)->slotStart();

        return $start !== null && $start->getTimestamp() < time()
            ? __('Betalen kan niet: je afhaalmoment is voorbij. Bestel opnieuw om een nieuw moment te kiezen.', 'minomarkt')
            : __('Betalen kan niet: je afhaalmoment is niet beschikbaar. Bestel opnieuw om een nieuw moment te kiezen.', 'minomarkt');
    }
}
