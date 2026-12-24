<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Admin\Interaction\SystemScreens;
use App\Core\Bootable;
use App\Core\Config\OptionsRepository;
use App\Helpers\DeferredSideEffects;
use App\Order\Order;
use App\Order\OrderHook;
use App\ThirdParty\Mollie\MollieGateway;
use App\ThirdParty\Notifications\Chat\ChatTopic;
use App\ThirdParty\Notifications\Chat\StaffAlerts;

final readonly class LatePaymentNote implements Bootable
{
    private const int BEFORE_PRINTING = 15;

    public function __construct(
        private SlotEngine $engine = new SlotEngine(),
        private OptionsRepository $options = new OptionsRepository(),
    ) {
    }

    public function boot(): void
    {
        foreach (OrderHook::processingTransitions() as $hook) {
            add_action($hook->value, [$this, 'explain'], self::BEFORE_PRINTING, 2);
        }
    }

    public function explain(int $orderId, ?\WC_Order $wc = null): void
    {
        $wc = $wc instanceof \WC_Order ? $wc : wc_get_order($orderId);
        if (!$wc instanceof \WC_Order || !MollieGateway::handles($wc) || did_action('woocommerce_pre_payment_complete') === 0) {
            return;
        }

        $order = Order::from($wc);
        $start = $order->slotStart();
        $end = $order->slotEnd();
        if ($start === null || $end === null) {
            return;
        }

        $this->engine->refreshAvailability();
        $availability = $this->engine->delayAvailability($start, $end, $orderId);
        $text = $this->text($availability, $order);
        if ($text === '' || ($availability === SlotAvailability::Full && $this->isHeld($wc))) {
            return;
        }

        $wc->add_order_note($text);
        $order->markStaffNote();
        DeferredSideEffects::run(static function () use ($order, $text): void {
            if (!StaffAlerts::broadcast(SystemScreens::orderAlert($order, __('Laat betaald', 'minomarkt'), $text), ChatTopic::Alerts)) {
                error_log(sprintf('[Mino LatePaymentNote] order=%s: no staff chat received the alert', $order->number()));
            }
        });
    }

    private function isHeld(\WC_Order $wc): bool
    {
        return PickupHold::active($wc, new \DateTimeImmutable('now', wp_timezone()), $this->options->pickup()->unpaidHoldMinutes());
    }

    private function text(SlotAvailability $availability, Order $order): string
    {
        return match ($availability) {
            SlotAvailability::Offered => '',
            SlotAvailability::Full => sprintf(
                __('Let op: de betaling kwam laat binnen en het afhaalmoment %s is intussen vol. Maak deze bestelling er toch bij of bel de klant voor een ander moment.', 'minomarkt'),
                $order->slotLabel(),
            ),
            SlotAvailability::NotOffered => sprintf(
                __('Let op: de betaling kwam laat binnen en het afhaalmoment %s kan niet. Bel de klant voor een nieuw moment.', 'minomarkt'),
                $order->slotLabel(),
            ),
        };
    }
}
