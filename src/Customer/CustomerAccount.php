<?php

declare(strict_types=1);

namespace App\Customer;

final readonly class CustomerAccount
{
    public function __construct(
        public int $userId,
        public string $name,
        public ?\DateTimeImmutable $memberSince,
    ) {
    }
}
