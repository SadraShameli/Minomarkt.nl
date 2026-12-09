<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final readonly class TelegramForumReport
{
    public function __construct(
        public string $chatId,
        public TelegramForumStatus $status,
        public int $createdTopics,
    ) {
    }

    public function describe(): string
    {
        return $this->createdTopics > 0
            ? sprintf(__('chat %1$s: %2$s (%3$d nieuw)', 'minomarkt'), $this->chatId, $this->status->label(), $this->createdTopics)
            : sprintf(__('chat %1$s: %2$s', 'minomarkt'), $this->chatId, $this->status->label());
    }
}
