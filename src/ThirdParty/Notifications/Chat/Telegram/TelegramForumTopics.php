<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\ThirdParty\Notifications\Chat\ChatTopic;

final class TelegramForumTopics
{
    private const OPTION = 'mino_telegram_forum_topics';

    private const GROUP_PREFIX = '-';

    private const SLOT_SEPARATOR = '|';

    private const OWNER_STATUS = 'creator';

    private const ADMINISTRATOR_STATUS = 'administrator';

    private const THREAD_NOT_FOUND = 'thread not found';

    /** @var array<string, array<string, int>>|null */
    private ?array $map = null;

    public function threadIdFor(TelegramChannelConfig $channel, string $chatId, ?ChatTopic $topic): ?int
    {
        if ($topic === null || !self::isGroup($chatId)) {
            return null;
        }

        $thread = $this->load()[self::slot($channel, $chatId)][$topic->value] ?? 0;

        return $thread > 0 ? $thread : null;
    }

    /**
     * @return list<TelegramForumReport>
     */
    public function ensureTopics(TelegramChannelConfig $channel): array
    {
        $this->map = null;
        $client = new TelegramClient($channel->botToken);
        $botId = $this->botId($client);
        $reports = [];

        foreach ($channel->chatIds as $chatId) {
            if (self::isGroup($chatId)) {
                $reports[] = $this->ensureChat($client, $channel, $chatId, $botId);
            }
        }

        return $reports;
    }

    public function forget(TelegramChannelConfig $channel, string $chatId, int $threadId): void
    {
        $map = $this->load();
        $slot = self::slot($channel, $chatId);
        if (!isset($map[$slot])) {
            return;
        }

        $map[$slot] = array_filter($map[$slot], static fn (int $thread): bool => $thread !== $threadId);
        $this->save($map);
    }

    public static function isThreadMissing(\WP_Error $error): bool
    {
        return stripos($error->get_error_message(), self::THREAD_NOT_FOUND) !== false;
    }

    private function ensureChat(TelegramClient $client, TelegramChannelConfig $channel, string $chatId, int $botId): TelegramForumReport
    {
        $chat = $client->getChat($chatId);
        if (is_wp_error($chat)) {
            return new TelegramForumReport($chatId, TelegramForumStatus::Unreachable, 0);
        }

        $slot = self::slot($channel, $chatId);
        $map = $this->load();
        $result = is_array($chat['result'] ?? null) ? $chat['result'] : [];

        if (empty($result['is_forum'])) {
            unset($map[$slot]);
            $this->save($map);

            return new TelegramForumReport($chatId, TelegramForumStatus::NotForum, 0);
        }

        if ($botId <= 0 || !$this->canManageTopics($client, $chatId, $botId)) {
            return new TelegramForumReport($chatId, TelegramForumStatus::MissingRights, 0);
        }

        $created = 0;
        $topics = $map[$slot] ?? [];
        foreach (ChatTopic::cases() as $topic) {
            if (($topics[$topic->value] ?? 0) > 0) {
                continue;
            }

            $response = $client->createForumTopic($chatId, $topic->icon()->label($topic->label()));
            $forumTopic = !is_wp_error($response) && is_array($response['result'] ?? null) ? $response['result'] : [];
            $threadId = (int) ($forumTopic['message_thread_id'] ?? 0);
            if ($threadId > 0) {
                $topics[$topic->value] = $threadId;
                $created++;
            }
        }

        $map[$slot] = $topics;
        $this->save($map);

        return new TelegramForumReport($chatId, TelegramForumStatus::Ready, $created);
    }

    private function canManageTopics(TelegramClient $client, string $chatId, int $botId): bool
    {
        $member = $client->getChatMember($chatId, $botId);
        $result = !is_wp_error($member) && is_array($member['result'] ?? null) ? $member['result'] : [];
        $status = (string) ($result['status'] ?? '');

        return $status === self::OWNER_STATUS || ($status === self::ADMINISTRATOR_STATUS && !empty($result['can_manage_topics']));
    }

    private function botId(TelegramClient $client): int
    {
        $me = $client->getMe();
        $result = !is_wp_error($me) && is_array($me['result'] ?? null) ? $me['result'] : [];

        return (int) ($result['id'] ?? 0);
    }

    /**
     * @return array<string, array<string, int>>
     */
    private function load(): array
    {
        if ($this->map !== null) {
            return $this->map;
        }

        $stored = get_option(self::OPTION, []);
        $map = [];
        foreach (is_array($stored) ? $stored : [] as $slot => $topics) {
            if (!is_string($slot) || !is_array($topics)) {
                continue;
            }

            foreach ($topics as $topic => $threadId) {
                if (is_string($topic) && ChatTopic::tryFrom($topic) !== null && is_int($threadId) && $threadId > 0) {
                    $map[$slot][$topic] = $threadId;
                }
            }
        }

        return $this->map = $map;
    }

    /**
     * @param array<string, array<string, int>> $map
     */
    private function save(array $map): void
    {
        $this->map = $map;
        update_option(self::OPTION, $map, false);
    }

    private static function slot(TelegramChannelConfig $channel, string $chatId): string
    {
        return $channel->channelId() . self::SLOT_SEPARATOR . $chatId;
    }

    private static function isGroup(string $chatId): bool
    {
        return str_starts_with($chatId, self::GROUP_PREFIX);
    }
}
