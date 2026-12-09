<?php

declare(strict_types=1);

namespace App\Customer;

final readonly class CustomerMatch
{
    public function __construct(
        public int $userId,
        public string $name,
        public string $email,
        public string $phone,
        public int $orderCount,
        public ?int $guestOrderId = null,
    ) {
    }

    public function isRegistered(): bool
    {
        return $this->userId > 0;
    }
}
