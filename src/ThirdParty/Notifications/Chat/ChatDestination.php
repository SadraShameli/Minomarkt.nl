<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Interaction\ChatConversation;

final readonly class ChatDestination
{
    public function __construct(
        public ChatConversation $conversation,
        public bool $mayPostNew,
    ) {
    }
}
