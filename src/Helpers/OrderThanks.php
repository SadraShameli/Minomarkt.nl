<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Order\Order;
use App\Order\OrderStatus;
use App\Order\PaymentOutcome;
use App\Pages\Drawing;
use App\Shop\ShopFacts;
use App\ThirdParty\Account\ReorderLink;
use App\ThirdParty\Account\Sections\OrdersSection;
use App\ThirdParty\Loyalty\PendingPoints;
use App\ThirdParty\Pickup\MissedPickupMoment;

final readonly class OrderThanks
{
    private function __construct(
        public string $title,
        public string $message,
        public PanelTone $tone,
        public Drawing $drawing,
        public bool $isPaid,
        public bool $isMomentMissed,
        public OrderReceipt $receipt,
        public ?OrderProgress $progress,
        public string $payUrl,
        public string $reorderUrl,
        public string $refreshUrl,
        public string $ordersUrl,
        public int $pendingPoints,
        public int $earnedPoints,
        public string $joinUrl,
        public string $reviewUrl,
        public string $address,
        public string $parking,
        public string $extensionsHtml,
    ) {
    }

    public static function of(\WC_Order $order, PaymentOutcome $outcome, string $extensionsHtml): self
    {
        $isPaid = $outcome === PaymentOutcome::Paid;
        $isMember = (int) $order->get_customer_id() > 0;
        $options = OptionsRepository::instance();
        $status = CustomerOrderStatus::of($order);

        return new self(
            title: self::title($order, $outcome, $status),
            message: self::message($order, $outcome, $status),
            tone: $isPaid ? PanelTone::Dark : PanelTone::Sand,
            drawing: $isPaid ? Drawing::FilledBag : Drawing::Clock,
            isPaid: $isPaid,
            isMomentMissed: MissedPickupMoment::isOf($order),
            receipt: OrderReceipt::of($order),
            progress: $isPaid ? OrderProgress::of($order) : null,
            payUrl: $status->payUrl,
            reorderUrl: $outcome->offersReorder() || $status->standing->needsNewOrder() ? ReorderLink::url($order) : '',
            refreshUrl: $outcome === PaymentOutcome::Pending && !$status->standing->isStuck() ? (string) $order->get_checkout_order_received_url() : '',
            ordersUrl: $isMember ? OrdersSection::url() : '',
            pendingPoints: PendingPoints::forOrder($order),
            earnedPoints: $isMember && Order::from($order)->isHandedOver() ? PendingPoints::earnedFor($order) : 0,
            joinUrl: $isPaid && !$isMember && !is_user_logged_in() && $options->loyalty()->isEnabled() ? (string) wc_get_page_permalink('myaccount') : '',
            reviewUrl: $isPaid && !$order->has_status(OrderStatus::NO_SHOW->value) ? $options->reviews()->googleReviewUrl() : '',
            address: ShopFacts::address(),
            parking: ShopFacts::parkingSentence(),
            extensionsHtml: $extensionsHtml,
        );
    }

    private static function title(\WC_Order $order, PaymentOutcome $outcome, CustomerOrderStatus $status): string
    {
        return match (true) {
            self::isPastPreparing($order), $status->standing->isStuck() => $status->label,
            MissedPickupMoment::isOf($order) => __('Betaling ontvangen', 'minomarkt'),
            default => $outcome->title(),
        };
    }

    private static function message(\WC_Order $order, PaymentOutcome $outcome, CustomerOrderStatus $status): string
    {
        return match (true) {
            $order->has_status(OrderStatus::READY_PICKUP->value) => __('Goed nieuws: je bestelling staat klaar om opgehaald te worden. We zien je graag in de winkel.', 'minomarkt'),
            self::isPastPreparing($order) => '',
            $status->standing->isStuck() => $status->explanation,
            MissedPickupMoment::isOf($order) => MissedPickupMoment::message(),
            default => $outcome->message($order->get_billing_email() !== ''),
        };
    }

    private static function isPastPreparing(\WC_Order $order): bool
    {
        return $order->has_status([OrderStatus::READY_PICKUP->value, OrderStatus::NO_SHOW->value, ...OrderStatus::handedOverValues()]);
    }
}
