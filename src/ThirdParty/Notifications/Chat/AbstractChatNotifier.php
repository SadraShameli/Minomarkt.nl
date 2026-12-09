<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Interaction\ChatConversation;
use App\Order\Order;

abstract class AbstractChatNotifier implements ChatNotifierInterface
{
    public function __construct(
        protected readonly ChatPresenter $presenter,
        protected readonly ChatTransport $transport,
    ) {
    }

    abstract public function platform(): ChatPlatform;

    abstract public function isConfigured(): bool;

    abstract public function isEnabled(): bool;

    /**
     * @return list<ChatDestination>
     */
    abstract protected function destinationsFor(ChatNotificationPayload $payload): array;

    public function deliver(ChatNotificationPayload $payload): ChatNotifierOutcome
    {
        if (!$this->isEnabled() || !$this->isConfigured()) {
            return ChatNotifierOutcome::from([]);
        }

        $destinations = $this->destinationsFor($payload);
        if ($destinations === []) {
            return ChatNotifierOutcome::from([]);
        }

        $message = $this->presenter->present($payload->screen);
        $order = $payload->orderId !== null ? Order::find($payload->orderId) : null;

        $deliveries = [];
        foreach ($destinations as $destination) {
            $delivery = $this->deliverTo($destination, $message, $order);
            if ($delivery !== null) {
                $deliveries[] = $delivery;
            }
        }

        return ChatNotifierOutcome::from($deliveries);
    }

    private function deliverTo(ChatDestination $destination, PlatformMessage $message, ?Order $order): ?ChatDeliveryResult
    {
        $conversation = $destination->conversation;
        $tracked = $order !== null ? $this->trackedMessage($order, $conversation) : null;

        if ($tracked !== null) {
            $edited = $this->transport->edit($conversation, $tracked, $message);

            if ($edited->retryAfterSeconds !== null && $order !== null) {
                $order->deferChatResync(new \DateTimeImmutable(sprintf('+%d seconds', $edited->retryAfterSeconds)));
            }

            if (!$edited->targetMissing) {
                return $edited;
            }
        } elseif (!$destination->mayPostNew) {
            return null;
        }

        $sent = $this->transport->send($conversation, $message);
        if ($sent->messageRef !== null && $order !== null) {
            $order->trackMessage($sent->messageRef);
        }

        return $sent;
    }

    /**
     * @return list<MessageRef>
     */
    protected function trackedMessagesFor(Order $order): array
    {
        return $order->trackedMessages();
    }

    private function trackedMessage(Order $order, ChatConversation $conversation): ?MessageRef
    {
        $slot = new MessageRef($this->platform(), $conversation->conversationId, $conversation->threadId, '', $conversation->botId);

        foreach ($this->trackedMessagesFor($order) as $ref) {
            if ($ref->sameSlot($slot)) {
                return $ref;
            }
        }

        return null;
    }
}
