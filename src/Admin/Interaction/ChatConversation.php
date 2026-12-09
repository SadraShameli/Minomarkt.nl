<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class ChatConversation
{
    public function __construct(
        public ChatPlatform $platform,
        public string $conversationId,
        public ?string $threadId,
        public bool $isGroup,
        public string $botId = '',
    ) {
    }
}
