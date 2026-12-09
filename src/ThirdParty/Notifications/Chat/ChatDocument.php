<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final readonly class ChatDocument
{
    public function __construct(
        public string $filename,
        public string $mimeType,
        public string $bytes,
    ) {
    }
}
