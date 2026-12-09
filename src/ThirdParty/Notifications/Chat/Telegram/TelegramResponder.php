<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final readonly class TelegramResponder
{
    /**
     * @param array<string, mixed>|null $keyboard
     */
    public function send(TelegramClient $client, string $chatId, string $text, ?array $keyboard = null, ?SendOptions $options = null): void
    {
        $result = $client->sendMessage($chatId, MessageBudget::trim($text), $keyboard, $options);

        if (is_wp_error($result)) {
            error_log(sprintf('[Mino Telegram send] %s', $result->get_error_message()));
        }
    }
}
