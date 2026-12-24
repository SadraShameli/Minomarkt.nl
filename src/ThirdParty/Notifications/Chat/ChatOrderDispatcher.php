<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Interaction\SystemScreens;
use App\Admin\Screen\OrderCardScreen;
use App\Helpers\DeferredSideEffects;
use App\Notification\NotificationEvent;
use App\Order\Order;
use App\Order\OrderHook;
use App\Order\OrderQuery;
use App\Order\OrderStatus;

final class ChatOrderDispatcher
{
    private const RESYNC_BATCH = 5;

    public function __construct(
        private readonly ChatNotificationRegistry $registry,
        private readonly OrderCardScreen $cards,
    ) {
        foreach (OrderHook::processingTransitions() as $hook) {
            add_action($hook->value, [$this, 'onOrderCreated'], 30, 2);
        }

        add_action(OrderHook::STATUS_PREPARING->value, [$this, 'onOrderPreparing'], 30, 2);
        add_action(OrderHook::STATUS_READY_PICKUP->value, [$this, 'onOrderReady'], 30, 2);
        add_action(OrderHook::STATUS_CANCELLED->value, [$this, 'onOrderCancelled'], 30, 2);
        foreach (OrderHook::handedOver() as $hook) {
            add_action($hook->value, [$this, 'onOrderHandedOver'], 30, 3);
        }
        add_action(OrderHook::STATUS_NO_SHOW->value, [$this, 'onOrderNoShow'], 30, 2);
        add_action(OrderHook::SLOT_CHANGED->value, [$this, 'onSlotChanged'], 30, 2);
        add_action(OrderHook::CARD_STALE->value, [$this, 'onCardStale'], 30, 1);
        add_action(OrderHook::STATUS_REFUNDED->value, [$this, 'onCardStale'], 30, 1);
        add_action(OrderHook::REFUND_FAILED->value, [$this, 'onRefundFailed'], 30, 3);
    }

    public function onOrderCreated(int $orderId, ?\WC_Order $order = null): void
    {
        $this->queue($orderId, NotificationEvent::ORDER_CREATED);
    }

    public function onOrderPreparing(int $orderId, ?\WC_Order $order = null): void
    {
        $this->queue($orderId, NotificationEvent::ORDER_PREPARING);
    }

    public function onOrderReady(int $orderId, ?\WC_Order $order = null): void
    {
        $this->queue($orderId, NotificationEvent::ORDER_READY);
    }

    public function onOrderCancelled(int $orderId, ?\WC_Order $order = null): void
    {
        $this->queue($orderId, NotificationEvent::ORDER_CANCELLED);
    }

    /**
     * @param array{from?: string, ...} $transition
     */
    public function onOrderHandedOver(int $orderId, ?\WC_Order $order = null, array $transition = []): void
    {
        $wasHandedOver = in_array($transition['from'] ?? '', OrderStatus::handedOverValues(), true);
        $this->queue($orderId, $wasHandedOver ? null : NotificationEvent::ORDER_PICKED_UP);
    }

    public function onOrderNoShow(int $orderId, ?\WC_Order $order = null): void
    {
        $this->queue($orderId, null);
    }

    public function onSlotChanged(int $orderId, ?\WC_Order $order = null): void
    {
        $this->queue($orderId, null);
    }

    public function onCardStale(int $orderId): void
    {
        $this->queue($orderId, null);
    }

    public function onRefundFailed(int $orderId, float $amount, string $error): void
    {
        DeferredSideEffects::run(function () use ($orderId, $amount, $error): void {
            $order = Order::find($orderId);
            if ($order === null) {
                return;
            }

            if (!$this->registry->dispatch(ChatNotificationPayload::staffBroadcast(SystemScreens::refundFailed($order, $amount, $error), ChatTopic::Alerts))) {
                error_log(sprintf('[Mino refund failure] order=%s: no staff chat received the alert', $order->number()));
            }
        });
    }

    private function queue(int $orderId, ?NotificationEvent $event): void
    {
        if ($orderId <= 0 || $this->registry->all() === []) {
            return;
        }

        DeferredSideEffects::run(function () use ($orderId, $event): void {
            $this->deliver($orderId, $event);
            $this->resyncDue();
        });
    }

    private function deliver(int $orderId, ?NotificationEvent $event): void
    {
        $order = Order::find($orderId);
        if ($order === null) {
            return;
        }

        $order->clearChatResync();
        $screen = $this->cards->forOrder($order);

        $this->registry->dispatch($event !== null
            ? ChatNotificationPayload::orderEvent($event, $screen, $order->id())
            : ChatNotificationPayload::orderRefresh($screen, $order->id()));
    }

    private function resyncDue(): void
    {
        foreach (OrderQuery::chatResyncDue(new \DateTimeImmutable('now', wp_timezone()), self::RESYNC_BATCH) as $orderId) {
            $this->deliver($orderId, null);
        }
    }
}
