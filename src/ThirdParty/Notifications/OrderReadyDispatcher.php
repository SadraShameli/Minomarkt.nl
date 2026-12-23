<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications;

use App\Helpers\DeferredSideEffects;
use App\Order\Order;
use App\Order\OrderHook;
use App\Shop\ShopFacts;
use App\ThirdParty\Notifications\Sms\CustomerSmsNotifier;
use App\ThirdParty\Notifications\Sms\SmsPurpose;

final class OrderReadyDispatcher
{
    public function __construct(private readonly CustomerSmsNotifier $sms)
    {
        add_action(OrderHook::STATUS_READY_PICKUP->value, [$this, 'dispatch'], 20, 2);
    }

    public function dispatch(int $orderId, ?\WC_Order $order = null): void
    {
        DeferredSideEffects::run(fn () => $this->notify($orderId));
    }

    private function notify(int $orderId): void
    {
        $o = Order::find($orderId);
        if ($o === null) {
            return;
        }

        if ($o->isReadyDispatched()) {
            return;
        }

        $message = sprintf(
            __('Hallo %1$s! Je bestelling %2$s bij %3$s staat klaar om opgehaald te worden.', 'minomarkt'),
            $o->effectiveCollectorName(),
            $o->number(),
            ShopFacts::name(),
        );

        if ($this->sms->send($o, $message, SmsPurpose::Ready)->isSent()) {
            $o->markReadyDispatched();
        }
    }
}
