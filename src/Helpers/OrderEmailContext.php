<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Core\Config\OptionsRepository;
use App\Order\Order;
use App\Order\OrderMeta;
use App\ThirdParty\Checkout\ForcePickup;
use App\ThirdParty\Loyalty\LoyaltyDiscountAmount;
use App\ThirdParty\Loyalty\LoyaltyAccount;
use App\ThirdParty\Loyalty\OrderLedgerPosition;
use App\ThirdParty\Loyalty\PendingPoints;
use App\ThirdParty\Notifications\Emails\OrderEmailDetail;
use App\ThirdParty\Notifications\Emails\OrderEmailField;
use App\ThirdParty\Woo\DepositFee;

final class OrderEmailContext
{
    /**
     * @return list<OrderEmailDetail>
     */
    public static function build(\WC_Order $order, bool $sentToAdmin): array
    {
        $wrapped = Order::from($order);
        $restaurant = OptionsRepository::instance()->restaurant();
        $locality = trim($restaurant->postcode() . ' ' . $restaurant->city());
        $address = implode("\n", array_filter([$restaurant->streetAddress(), $locality], static fn (string $value): bool => $value !== ''));
        $collectorName = $wrapped->collectorName();
        $notes = $wrapped->customerNote();

        $details = [
            new OrderEmailDetail(OrderEmailField::PickupWindow, self::pickupWindow($wrapped)),
            new OrderEmailDetail(OrderEmailField::PickupMethod, ForcePickup::methodLabel()),
            new OrderEmailDetail(OrderEmailField::PickupAddress, $address),
            new OrderEmailDetail(OrderEmailField::CollectorName, $collectorName !== '' ? $collectorName : $wrapped->customerName()),
            new OrderEmailDetail(OrderEmailField::CollectorPhone, $wrapped->effectivePhone()),
            new OrderEmailDetail(OrderEmailField::PickupNotes, $notes !== trim($order->get_customer_note()) ? $notes : ''),
            new OrderEmailDetail(OrderEmailField::CreatedAt, self::date($order->get_date_created())),
            new OrderEmailDetail(OrderEmailField::Status, $sentToAdmin ? $wrapped->statusLabel() : CustomerOrderStatus::of($order)->label),
            new OrderEmailDetail(OrderEmailField::PaidAt, self::date($order->get_date_paid())),
            new OrderEmailDetail(OrderEmailField::Coupons, implode("\n", array_map(
                static fn (CouponView $coupon): string => $coupon->label . ': ' . HtmlText::plain($coupon->discountHtml),
                CouponView::fromOrder($order),
            ))),
            new OrderEmailDetail(OrderEmailField::IncludedDeposit, self::amount(DepositFee::orderIncludedTotal($order), $order)),
            new OrderEmailDetail(OrderEmailField::RefundedTotal, self::amount((float) $order->get_total_refunded(), $order)),
        ];

        if ((int) $order->get_customer_id() > 0) {
            $earned = PendingPoints::earnedFor($order);
            $pending = PendingPoints::forOrder($order);
            $pointValue = (float) $order->get_meta(OrderMeta::LOYALTY_POINT_VALUE->value, true);
            $redeemed = $pointValue > 0
                ? LoyaltyDiscountAmount::pointsForOrder($order, $pointValue)
                : OrderLedgerPosition::of(LoyaltyAccount::loadFor((int) $order->get_customer_id()), (int) $order->get_id())->initialRedemption;
            $details[] = new OrderEmailDetail(OrderEmailField::EarnedPoints, $earned > 0 && ($sentToAdmin || $wrapped->isHandedOver()) ? (string) $earned : '');
            $details[] = new OrderEmailDetail(OrderEmailField::PendingPoints, $pending > 0 ? (string) $pending : '');
            $details[] = new OrderEmailDetail(OrderEmailField::RedeemedPoints, $redeemed > 0 ? (string) $redeemed : '');
        }

        if ($sentToAdmin) {
            $details[] = new OrderEmailDetail(OrderEmailField::Origin, $wrapped->origin()->label());
            $details[] = new OrderEmailDetail(OrderEmailField::TransactionReference, (string) $order->get_transaction_id());
        }

        return array_values(array_filter($details, static fn (OrderEmailDetail $detail): bool => trim($detail->value) !== ''));
    }

    private static function pickupWindow(Order $order): string
    {
        $start = $order->slotStart();
        $end = $order->slotEnd();
        if ($start === null) {
            return __('Niet vastgelegd', 'minomarkt');
        }

        $label = (string) wp_date('l j F Y · H:i', $start->getTimestamp());
        if ($end !== null && $end > $start) {
            $format = $start->format('Y-m-d') === $end->format('Y-m-d') ? 'H:i' : 'l j F Y · H:i';
            $label = TimeRange::join($label, (string) wp_date($format, $end->getTimestamp()));
        }

        return $label;
    }

    private static function date(?\WC_DateTime $date): string
    {
        return $date !== null ? (string) wp_date('j F Y · H:i', $date->getTimestamp()) : '';
    }

    private static function amount(float $amount, \WC_Order $order): string
    {
        return $amount > 0 ? HtmlText::plain(wc_price($amount, ['currency' => $order->get_currency()])) : '';
    }
}
