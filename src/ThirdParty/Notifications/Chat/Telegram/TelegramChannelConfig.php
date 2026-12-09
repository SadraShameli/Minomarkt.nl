<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Notification\NotificationEvent;

final class TelegramChannelConfig
{
    /**
     * @param array<int, string> $chatIds
     * @param array<int, string> $events
     */
    public function __construct(
        public readonly int $channelIndex,
        public readonly string $botToken,
        public readonly array $chatIds,
        public readonly array $events,
        public readonly string $secretToken,
        public readonly bool $enabled,
        public readonly string $webhookBaseUrl = '',
    ) {
    }

    public function channelId(): string
    {
        return substr(hash_hmac('sha256', $this->botToken, wp_salt()), 0, 16);
    }

    public function supports(NotificationEvent $event): bool
    {
        return in_array($event->value, $this->events, true);
    }

    public function isConfigured(): bool
    {
        return $this->botToken !== '' && $this->chatIds !== [];
    }

    public function isReady(): bool
    {
        return $this->enabled && $this->isConfigured();
    }

    public function isAuthorizedChat(string $chatId): bool
    {
        return in_array($chatId, $this->chatIds, true);
    }

    /**
     * @param array<string, mixed> $row
     */
    public static function fromAcfRow(int $index, array $row): self
    {
        $chatIds = [];
        $recipients = is_array($row['recipients'] ?? null) ? $row['recipients'] : [];
        foreach ($recipients as $recipient) {
            if (!is_array($recipient) || !(bool) ($recipient['enabled'] ?? true)) {
                continue;
            }

            $id = trim((string) ($recipient['chat_id'] ?? ''));
            if ($id !== '') {
                $chatIds[] = $id;
            }
        }

        $events = is_array($row['events'] ?? null) ? array_values(array_filter($row['events'], 'is_string')) : [];

        return new self(
            channelIndex: $index,
            botToken: trim((string) ($row['bot_token'] ?? '')),
            chatIds: $chatIds,
            events: $events,
            secretToken: trim((string) ($row['secret_token'] ?? '')),
            enabled: (bool) ($row['enabled'] ?? false),
            webhookBaseUrl: rtrim(trim((string) ($row['webhook_base_url'] ?? '')), '/'),
        );
    }
}
