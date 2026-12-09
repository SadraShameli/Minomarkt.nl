<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\ThirdParty\Notifications\Chat\ChatEndpointStatus;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatWebhookRegistrar;

final readonly class TelegramWebhookRegistrar implements ChatWebhookRegistrar
{
    public function __construct(
        private TelegramChannelRegistry $channels,
        private WebhookManager $webhooks,
        private TelegramForumTopics $topics,
    ) {
    }

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    public function status(): array
    {
        $statuses = [];
        foreach ($this->readyChannels() as $channel) {
            $statuses[] = $this->statusOf($channel, '');
        }

        return $statuses;
    }

    public function sync(): array
    {
        $statuses = [];
        foreach ($this->readyChannels() as $channel) {
            if (!$this->webhooks->syncChannel($channel)) {
                $statuses[] = $this->statusOf($channel, __('instellen mislukt', 'minomarkt'));
                continue;
            }

            $forum = implode('; ', array_map(
                static fn (TelegramForumReport $report): string => $report->describe(),
                $this->topics->ensureTopics($channel),
            ));
            $statuses[] = $this->statusOf($channel, $forum);
        }

        return $statuses;
    }

    /**
     * @return list<TelegramChannelConfig>
     */
    private function readyChannels(): array
    {
        return array_values(array_filter(
            $this->channels->all(),
            static fn (TelegramChannelConfig $channel): bool => $channel->isReady() && $channel->secretToken !== '',
        ));
    }

    private function statusOf(TelegramChannelConfig $channel, string $detail): ChatEndpointStatus
    {
        $expected = $this->webhooks->webhookUrl($channel);
        $info = (new TelegramClient($channel->botToken))->getWebhookInfo();
        $endpoint = sprintf(__('kanaal %d', 'minomarkt'), $channel->channelIndex + 1);

        if (is_wp_error($info)) {
            return new ChatEndpointStatus(ChatPlatform::Telegram, $endpoint, $expected, false, null, trim($info->get_error_message() . ' ' . $detail));
        }

        $result = is_array($info['result'] ?? null) ? $info['result'] : [];
        $lastError = trim((string) ($result['last_error_message'] ?? ''));

        return new ChatEndpointStatus(
            platform: ChatPlatform::Telegram,
            endpoint: $endpoint,
            url: $expected,
            registered: (string) ($result['url'] ?? '') === $expected,
            pendingUpdates: is_int($result['pending_update_count'] ?? null) ? $result['pending_update_count'] : null,
            detail: trim(implode(' · ', array_filter([$lastError, $detail], static fn (string $part): bool => $part !== ''))),
        );
    }
}
