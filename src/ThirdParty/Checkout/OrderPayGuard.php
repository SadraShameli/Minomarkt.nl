<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\Bootable;
use App\Order\Order;
use App\Order\OrderMeta;
use App\ThirdParty\Pickup\PickupBookingLock;
use App\ThirdParty\Pickup\SlotEngine;

final readonly class OrderPayGuard implements Bootable
{
    public function __construct(private SlotEngine $engine = new SlotEngine())
    {
    }

    public function boot(): void
    {
        add_action('woocommerce_before_pay_action', [$this, 'guard']);
    }

    public function guard(\WC_Order $order): void
    {
        if (wc_notice_count('error') > 0) {
            return;
        }
        $start = Order::from($order)->slotStart();
        try {
            $allowed = $start === null
                ? $this->engine->canPayAgain($order)
                : PickupBookingLock::forSlot($start, function () use ($order, $start): bool {
                    $this->engine->refreshAvailability();
                    $fresh = Order::findFresh((int) $order->get_id())?->wc();
                    if ($fresh === null || Order::from($fresh)->slotStart() != $start || !$this->engine->canPayAgain($fresh)) {
                        return false;
                    }
                    if ($this->engine->unpaidHoldExpired($fresh)) {
                        $until = $this->engine->newHoldUntil();
                        $fresh->update_meta_data(OrderMeta::PICKUP_HOLD_UNTIL->value, $until);
                        $fresh->save_meta_data();
                        $verified = Order::requireFresh((int) $order->get_id())->wc();
                        if ($verified->get_meta(OrderMeta::PICKUP_HOLD_UNTIL->value) !== $until) {
                            return false;
                        }
                        $order->update_meta_data(OrderMeta::PICKUP_HOLD_UNTIL->value, $until);
                        $this->engine->clearCapacityCache();
                    }

                    return true;
                }, static fn (): bool => false);
        } catch (\Throwable $error) {
            error_log(sprintf('[Mino OrderPayGuard] Order %d hold renewal failed: %s.', $order->get_id(), $error::class));
            $allowed = false;
        }
        if (!$allowed) {
            wc_add_notice(__('Dit afhaalmoment is niet meer beschikbaar. Bestel opnieuw om een nieuw moment te kiezen.', 'minomarkt'), 'error');
        }
    }

    public static function canPayAgain(\WC_Order $order): bool
    {
        return (new SlotEngine())->canPayAgain($order);
    }
}
