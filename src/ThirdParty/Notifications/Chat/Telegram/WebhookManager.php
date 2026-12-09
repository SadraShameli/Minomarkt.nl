<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Actor\AdministratorRegistry;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final class WebhookManager
{
    public function __construct(
        private readonly TelegramChannelRegistry $registry,
        private readonly AdministratorRegistry $administrators,
        private readonly TelegramCommandSyncer $commandSyncer,
        private readonly TelegramForumTopics $topics,
    ) {
        add_action('acf/save_post', [$this, 'onOptionsSaved'], 20);
    }

    public function onOptionsSaved(string|int $postId): void
    {
        if ($postId !== 'options') {
            return;
        }

        $root = get_field('notifications', 'option');
        $rows = (is_array($root) && is_array($root['channels'] ?? null)) ? $root['channels'] : null;
        if (!is_array($rows)) {
            return;
        }

        $touched = false;
        foreach ($rows as $index => $row) {
            if (!is_array($row) || ($row['type'] ?? '') !== ChatPlatform::Telegram->value) {
                continue;
            }

            $secret = trim((string) ($row['secret_token'] ?? ''));
            if ($secret === '') {
                $rows[$index]['secret_token'] = $this->generateSecret();
                $touched = true;
            }
        }

        if ($touched) {
            $root['channels'] = $rows;
            update_field('notifications', $root, 'option');
        }

        $this->registry->flush();
        $this->administrators->flush();

        foreach ($this->registry->all() as $channel) {
            if (!$channel->isReady() || $channel->secretToken === '') {
                continue;
            }

            $this->syncChannel($channel);
        }
    }

    public function syncChannel(TelegramChannelConfig $channel): bool
    {
        $url = $this->webhookUrl($channel);
        if (!str_starts_with($url, 'https://')) {
            return false;
        }

        $client = new TelegramClient($channel->botToken);
        $result = $client->setWebhook($url, $channel->secretToken);
        if (is_wp_error($result)) {
            error_log(sprintf('[Mino Telegram setWebhook] %s', $result->get_error_message()));

            return false;
        }

        try {
            $this->commandSyncer->syncChannel($channel);
        } catch (TelegramCommandSyncFailed $error) {
            error_log($error->getMessage());

            return false;
        }
        $this->topics->ensureTopics($channel);

        return true;
    }

    public function webhookUrl(TelegramChannelConfig $channel): string
    {
        $path = sprintf('mino/v1/telegram/webhook/%s', $channel->channelId());

        if ($channel->webhookBaseUrl !== '') {
            return sprintf('%s/wp-json/%s', $channel->webhookBaseUrl, $path);
        }

        return rest_url($path);
    }

    private function generateSecret(): string
    {
        return bin2hex(random_bytes(16));
    }
}
