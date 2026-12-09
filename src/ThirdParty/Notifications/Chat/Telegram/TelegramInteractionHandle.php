<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Interaction\InteractionHandle;

final readonly class TelegramInteractionHandle implements InteractionHandle
{
    private const PRIVATE_CHAT_TYPE = 'private';

    public function __construct(
        public TelegramChannelConfig $channel,
        public TelegramFrom $from,
        public string $chatId,
        public string $chatType,
        public ?int $threadId,
        public int $messageId,
        public string $callbackQueryId,
        public string $commandName,
        public string $callbackData,
        public int $ephemeralMessageId = 0,
    ) {
    }

    public function isCallback(): bool
    {
        return $this->callbackQueryId !== '';
    }

    public function isPrivateChat(): bool
    {
        return $this->chatType === self::PRIVATE_CHAT_TYPE;
    }

    public function isEphemeralSource(): bool
    {
        return $this->ephemeralMessageId > 0;
    }

    public function receiverId(): int
    {
        return ctype_digit($this->from->id) ? (int) $this->from->id : 0;
    }

    public function client(): TelegramClient
    {
        return new TelegramClient($this->channel->botToken);
    }
}
