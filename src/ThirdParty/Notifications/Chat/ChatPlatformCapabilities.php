<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final readonly class ChatPlatformCapabilities
{
    public function __construct(
        public int $maxMessageLength,
        public int $maxButtonsPerRow,
        public int $maxButtonRows,
        public int $maxCallbackIdLength,
        public bool $supportsEditing,
        public bool $supportsEphemeralReplies,
        public bool $supportsThreads,
        public bool $supportsSelects,
        public bool $supportsModals,
        public bool $supportsFreeTextReplies,
        public bool $requiresDeferredAcknowledgement,
    ) {
    }
}
