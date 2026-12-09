<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Order\Order;
use App\Order\OrderMeta;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\MessageRef;

final class LegacyTelegramMessages
{
    /**
     * @return list<MessageRef>
     */
    public static function for(Order $order): array
    {
        $raw = (string) $order->wc()->get_meta(OrderMeta::LEGACY_TELEGRAM_MESSAGES->value);
        $decoded = $raw !== '' ? json_decode($raw, true) : null;
        if (!is_array($decoded)) {
            return [];
        }

        $refs = [];
        foreach ($decoded as $channelId => $chats) {
            if (!is_string($channelId) || !is_array($chats)) {
                continue;
            }
            foreach ($chats as $chatId => $messageId) {
                if ((int) $messageId > 0) {
                    $refs[] = new MessageRef(ChatPlatform::Telegram, (string) $chatId, null, (string) (int) $messageId, $channelId);
                }
            }
        }

        return $refs;
    }
}
