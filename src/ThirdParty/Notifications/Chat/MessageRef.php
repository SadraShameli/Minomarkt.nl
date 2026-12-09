<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final readonly class MessageRef implements \JsonSerializable
{
    public function __construct(
        public ChatPlatform $platform,
        public string $conversationId,
        public ?string $threadId,
        public string $messageId,
        public string $botId = '',
    ) {
    }

    public function sameSlot(self $other): bool
    {
        return $this->slotKey() === $other->slotKey();
    }

    /**
     * @return array{platform: string, conversation: string, thread: string|null, message: string, bot: string}
     */
    public function jsonSerialize(): array
    {
        return [
            'platform' => $this->platform->value,
            'conversation' => $this->conversationId,
            'thread' => $this->threadId,
            'message' => $this->messageId,
            'bot' => $this->botId,
        ];
    }

    public static function fromStored(mixed $row): ?self
    {
        if (!is_array($row)) {
            return null;
        }

        $platform = ChatPlatform::tryFrom((string) ($row['platform'] ?? ''));
        $conversation = (string) ($row['conversation'] ?? '');
        $message = (string) ($row['message'] ?? '');
        $thread = $row['thread'] ?? null;

        if ($platform === null || $conversation === '' || $message === '' || $message === '0') {
            return null;
        }

        return new self(
            platform: $platform,
            conversationId: $conversation,
            threadId: is_scalar($thread) && (string) $thread !== '' ? (string) $thread : null,
            messageId: $message,
            botId: (string) ($row['bot'] ?? ''),
        );
    }

    private function slotKey(): string
    {
        return implode("\0", [$this->platform->value, $this->botId, $this->conversationId, $this->threadId ?? '']);
    }
}
