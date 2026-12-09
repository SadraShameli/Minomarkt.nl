<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

final readonly class EphemeralMessageParameters
{
    public function __construct(
        public int $receiverUserId,
        public string $callbackQueryId = '',
        public bool $replaceCallbackQueryMessage = false,
    ) {
    }

    /**
     * @return array<string, mixed>
     */
    public function toPayload(): array
    {
        $payload = ['receiver_user_id' => $this->receiverUserId];

        if ($this->callbackQueryId !== '') {
            $payload['callback_query_id'] = $this->callbackQueryId;
            $payload['replace_callback_query_message'] = $this->replaceCallbackQueryMessage;
        }

        return $payload;
    }
}
