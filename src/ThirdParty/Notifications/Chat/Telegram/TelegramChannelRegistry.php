<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Notification\NotificationEvent;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final class TelegramChannelRegistry
{
    /** @var array<int, TelegramChannelConfig>|null */
    private ?array $cache = null;

    /**
     * @return array<int, TelegramChannelConfig>
     */
    public function all(): array
    {
        if ($this->cache !== null) {
            return $this->cache;
        }

        if (!function_exists('get_field')) {
            return $this->cache = [];
        }

        $root = get_field('notifications', 'option');
        $rows = is_array($root) ? ($root['channels'] ?? []) : [];

        $channels = [];
        foreach ((array) $rows as $index => $row) {
            if (!is_array($row)) {
                continue;
            }

            $type = trim((string) ($row['type'] ?? ''));
            if ($type !== ChatPlatform::Telegram->value) {
                continue;
            }

            $channels[] = TelegramChannelConfig::fromAcfRow((int) $index, $row);
        }

        return $this->cache = $channels;
    }

    public function flush(): void
    {
        $this->cache = null;
    }

    public function findByChannelId(string $channelId): ?TelegramChannelConfig
    {
        foreach ($this->all() as $channel) {
            if ($channel->channelId() === $channelId) {
                return $channel;
            }
        }

        return null;
    }

    /**
     * @return array<int, TelegramChannelConfig>
     */
    public function findByChatId(string $chatId): array
    {
        $matches = [];
        foreach ($this->all() as $channel) {
            if ($channel->isAuthorizedChat($chatId)) {
                $matches[] = $channel;
            }
        }

        return $matches;
    }

    /**
     * @return array<int, TelegramChannelConfig>
     */
    public function readyChannelsForEvent(NotificationEvent $event): array
    {
        $matches = [];
        foreach ($this->all() as $channel) {
            if ($channel->isReady() && $channel->supports($event)) {
                $matches[] = $channel;
            }
        }

        return $matches;
    }
}
