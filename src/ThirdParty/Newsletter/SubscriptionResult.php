<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

final readonly class SubscriptionResult
{
    public function __construct(
        public SubscriptionDisposition $disposition,
        public ?int $httpStatus = null,
        public ?int $retryAfterSeconds = null,
    ) {
    }

    public function isAccepted(): bool
    {
        return $this->disposition === SubscriptionDisposition::Accepted;
    }
}
