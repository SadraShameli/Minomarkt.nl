<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

final readonly class ChatSystemNotice
{
    public function __construct(
        public ChatSystemNoticeKind $kind,
        public ChatConversation $conversation,
        public ?string $replacementConversationId,
    ) {
    }
}
