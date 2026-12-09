<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Interaction\ChatConversation;
use App\Order\Order;
use App\ThirdParty\Notifications\Chat\AbstractChatNotifier;
use App\ThirdParty\Notifications\Chat\ChatDestination;
use App\ThirdParty\Notifications\Chat\ChatDispatchKind;
use App\ThirdParty\Notifications\Chat\ChatNotificationPayload;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\MessageRef;

final class TelegramChatNotifier extends AbstractChatNotifier
{
    private const GROUP_CHAT_PREFIX = '-';

    public function __construct(
        TelegramChatPresenter $presenter,
        TelegramChatTransport $transport,
        private readonly TelegramChannelRegistry $channels,
        private readonly TelegramForumTopics $topics,
    ) {
        parent::__construct($presenter, $transport);
    }

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    public function isConfigured(): bool
    {
        foreach ($this->channels->all() as $channel) {
            if ($channel->isConfigured()) {
                return true;
            }
        }

        return false;
    }

    public function isEnabled(): bool
    {
        foreach ($this->channels->all() as $channel) {
            if ($channel->isReady()) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return list<ChatDestination>
     */
    protected function destinationsFor(ChatNotificationPayload $payload): array
    {
        $destinations = [];
        $seen = [];

        foreach ($this->channels->all() as $channel) {
            if (!$channel->isReady()) {
                continue;
            }

            $mayPostNew = match ($payload->kind) {
                ChatDispatchKind::OrderEvent => $payload->event !== null && $channel->supports($payload->event),
                ChatDispatchKind::OrderRefresh => false,
                ChatDispatchKind::StaffBroadcast => true,
            };

            foreach ($channel->chatIds as $chatId) {
                $key = $channel->channelId() . '|' . $chatId;
                $isGroup = str_starts_with($chatId, self::GROUP_CHAT_PREFIX);
                if (isset($seen[$key]) || (!$isGroup && $payload->topic?->sharedOnly() === true)) {
                    continue;
                }
                $seen[$key] = true;

                $thread = $this->topics->threadIdFor($channel, $chatId, $payload->topic);
                $destinations[] = new ChatDestination(
                    new ChatConversation(
                        ChatPlatform::Telegram,
                        $chatId,
                        $thread !== null ? (string) $thread : null,
                        $isGroup,
                        $channel->channelId(),
                    ),
                    $mayPostNew,
                );
            }
        }

        return $destinations;
    }

    /**
     * @return list<MessageRef>
     */
    protected function trackedMessagesFor(Order $order): array
    {
        return [...$order->trackedMessages(), ...LegacyTelegramMessages::for($order)];
    }
}
