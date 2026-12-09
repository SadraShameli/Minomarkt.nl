<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Interaction\ContinuationHandle;

final readonly class TelegramContinuationHandle implements ContinuationHandle
{
    public function __construct(
        public TelegramChannelConfig $channel,
        public string $chatId,
        public ?int $threadId,
    ) {
    }
}
