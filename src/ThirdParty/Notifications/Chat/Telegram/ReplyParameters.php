<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final readonly class ReplyParameters
{
    public function __construct(
        public int $messageId,
        public bool $allowSendingWithoutReply = true,
        public int $ephemeralMessageId = 0,
    ) {
    }

    public static function toEphemeral(int $ephemeralMessageId): self
    {
        return new self(0, false, $ephemeralMessageId);
    }

    /**
     * @return array<string, mixed>
     */
    public function toPayload(): array
    {
        if ($this->ephemeralMessageId > 0) {
            return ['ephemeral_message_id' => $this->ephemeralMessageId];
        }

        return [
            'message_id' => $this->messageId,
            'allow_sending_without_reply' => $this->allowSendingWithoutReply,
        ];
    }
}
