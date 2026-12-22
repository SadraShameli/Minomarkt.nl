<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Testing;

final readonly class TestMail
{
    /**
     * @param \Closure(): mixed $send
     */
    public function __construct(
        public string $key,
        public string $label,
        public \Closure $send,
    ) {
    }
}
