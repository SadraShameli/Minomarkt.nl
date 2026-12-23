<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\WelcomeOffer;

use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Order\Order;
use App\Order\OrderHook;
use App\Order\OrderQuery;
use App\ThirdParty\Notifications\Sms\PhoneNumber;

final class SecondWelcomeOrderNote implements Bootable
{
    private const int BEFORE_PRINTING = 15;

    public function boot(): void
    {
        foreach (OrderHook::processingTransitions() as $hook) {
            add_action($hook->value, [$this, 'explain'], self::BEFORE_PRINTING, 2);
        }
    }

    public function explain(int $orderId, ?\WC_Order $order = null): void
    {
        $order = $order instanceof \WC_Order ? $order : wc_get_order($orderId);
        $code = wc_format_coupon_code(OptionsRepository::instance()->welcomeOffer()->couponCode());
        if (!$order instanceof \WC_Order || $code === '' || !in_array($code, array_map(wc_format_coupon_code(...), $order->get_coupon_codes()), true)) {
            return;
        }

        $paid = array_diff(OrderQuery::idsOfPerson(
            $order->get_billing_email(),
            $order->get_customer_id(),
            PhoneNumber::fromInput($order->get_billing_phone()),
            OrderQuery::paidStatuses(),
        ), [$orderId]);
        if ($paid === []) {
            return;
        }

        sort($paid);
        $order->add_order_note(sprintf(
            __('Let op: welkomstkorting op een extra bestelling. Deze klant heeft ook betaald voor bestelling %s. Er is niets geannuleerd; beslis zelf of je de korting laat staan.', 'minomarkt'),
            implode(', ', array_map(static fn (int $id): string => '#' . $id, $paid)),
        ));
        Order::from($order)->markStaffNote();
    }
}
