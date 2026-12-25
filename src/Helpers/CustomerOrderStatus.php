<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Order\Order;
use App\Order\OrderStatus;
use App\Order\PaymentOutcome;
use App\ThirdParty\Checkout\OrderPayGuard;
use App\ThirdParty\Pickup\SlotEngine;
use Automattic\WooCommerce\Enums\OrderStatus as WcOrderStatus;

final readonly class CustomerOrderStatus
{
    private function __construct(
        public string $label,
        public string $explanation,
        public string $payUrl,
        public PaymentStanding $standing,
    ) {
    }

    public static function of(\WC_Order $order): self
    {
        $standing = self::standing($order);

        return new self(
            self::label($order, $standing),
            self::explanation($order, $standing),
            $standing === PaymentStanding::Payable ? (string) $order->get_checkout_payment_url() : '',
            $standing,
        );
    }

    private static function closedExplanation(\WC_Order $order): string
    {
        return sprintf(
            self::isMomentOver($order)
                ? __('Betalen kan niet: je afhaalmoment is voorbij. Bestel opnieuw om een nieuw moment te kiezen. Al betaald? Bel ons eerst op %s.', 'minomarkt')
                : __('Betalen kan niet: je afhaalmoment is niet beschikbaar. Bestel opnieuw om een nieuw moment te kiezen. Al betaald? Bel ons eerst op %s.', 'minomarkt'),
            ContactChannels::current()->phone,
        );
    }

    private static function standing(\WC_Order $order): PaymentStanding
    {
        return match (true) {
            $order->has_status(WcOrderStatus::ON_HOLD) => self::standingOnHold($order),
            !$order->needs_payment() => PaymentStanding::Settled,
            OrderPayGuard::canPayAgain($order) => PaymentStanding::Payable,
            $order->has_status(WcOrderStatus::PENDING) && !(new SlotEngine())->unpaidHoldExpired($order) => PaymentStanding::Awaited,
            default => PaymentStanding::Closed,
        };
    }

    private static function standingOnHold(\WC_Order $order): PaymentStanding
    {
        return match (true) {
            Order::from($order)->isPaid(), $order->get_payment_method() === \WC_Gateway_COD::ID => PaymentStanding::Paused,
            self::isMomentOver($order) => PaymentStanding::Unconfirmed,
            default => PaymentStanding::Awaited,
        };
    }

    private static function label(\WC_Order $order, PaymentStanding $standing): string
    {
        return match (true) {
            Order::from($order)->isHandedOver() => (string) wc_get_order_status_name(OrderStatus::PICKED_UP->value),
            $order->has_status(WcOrderStatus::FAILED) => PaymentOutcome::Failed->title(),
            $standing === PaymentStanding::Closed => __('Niet betaald', 'minomarkt'),
            $standing === PaymentStanding::Unconfirmed => __('Betaling niet bevestigd', 'minomarkt'),
            $standing === PaymentStanding::Awaited => __('Wachtend op betaling', 'minomarkt'),
            default => Order::from($order)->statusLabel(),
        };
    }

    private static function explanation(\WC_Order $order, PaymentStanding $standing): string
    {
        return match ($standing) {
            PaymentStanding::Closed => self::closedExplanation($order),
            PaymentStanding::Unconfirmed => sprintf(
                __('Je afhaalmoment is voorbij en je betaling is niet bevestigd. Is er geld afgeschreven? Bel ons op %s. Zo niet, bestel dan opnieuw.', 'minomarkt'),
                ContactChannels::current()->phone,
            ),
            PaymentStanding::Paused => sprintf(
                self::isMomentOver($order)
                    ? __('Je afhaalmoment is voorbij. Bel ons op %s over deze bestelling.', 'minomarkt')
                    : __('Je bestelling staat in de wacht. Bel ons op %s als je vragen hebt.', 'minomarkt'),
                ContactChannels::current()->phone,
            ),
            PaymentStanding::Awaited => __('We verwerken je bestelling zodra de betaling is bevestigd.', 'minomarkt'),
            PaymentStanding::Payable, PaymentStanding::Settled => $order->has_status(WcOrderStatus::FAILED) ? PaymentOutcome::Failed->message(false) : '',
        };
    }

    private static function isMomentOver(\WC_Order $order): bool
    {
        $wrapped = Order::from($order);
        $end = $wrapped->slotEnd() ?? $wrapped->slotStart();

        return $end !== null && $end->getTimestamp() < time();
    }
}
