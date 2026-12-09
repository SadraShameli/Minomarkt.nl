<?php

declare(strict_types=1);

namespace App\Core\Http;

final readonly class JsonHttpResponse
{
    /**
     * @param array<string, mixed> $body
     */
    public function __construct(
        public int $status,
        public array $body,
        public ?int $retryAfterSeconds = null,
    ) {
    }

    public function isSuccess(): bool
    {
        return $this->status >= 200 && $this->status < 300;
    }
}
