<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

final readonly class ChatDeliveryResult
{
    private function __construct(
        public bool $success,
        public ?MessageRef $messageRef,
        public ?int $retryAfterSeconds,
        public bool $permanentFailure,
        public bool $targetMissing = false,
    ) {
    }

    public static function ok(MessageRef $ref): self
    {
        return new self(true, $ref, null, false);
    }

    public static function retry(int $seconds): self
    {
        return new self(false, null, max(1, $seconds), false);
    }

    public static function failed(bool $permanent = false): self
    {
        return new self(false, null, null, $permanent);
    }

    public static function targetMissing(): self
    {
        return new self(false, null, null, true, true);
    }
}
