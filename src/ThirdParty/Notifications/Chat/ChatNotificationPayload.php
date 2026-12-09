<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Screen\Screen;
use App\Notification\NotificationEvent;

final readonly class ChatNotificationPayload
{
    private function __construct(
        public ChatDispatchKind $kind,
        public Screen $screen,
        public ?NotificationEvent $event,
        public ?int $orderId,
        public ?ChatTopic $topic,
    ) {
    }

    public static function orderEvent(NotificationEvent $event, Screen $screen, int $orderId): self
    {
        return new self(ChatDispatchKind::OrderEvent, $screen, $event, $orderId, $screen->delivery->topic ?? ChatTopic::Orders);
    }

    public static function orderRefresh(Screen $screen, int $orderId): self
    {
        return new self(ChatDispatchKind::OrderRefresh, $screen, null, $orderId, $screen->delivery->topic ?? ChatTopic::Orders);
    }

    public static function staffBroadcast(Screen $screen, ChatTopic $topic): self
    {
        return new self(ChatDispatchKind::StaffBroadcast, $screen->delivery->topic === $topic ? $screen : $screen->inTopic($topic), null, null, $topic);
    }

    public function label(): string
    {
        return $this->event->value ?? $this->kind->name;
    }
}
