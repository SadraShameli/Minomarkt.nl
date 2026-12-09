<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

final readonly class NewsletterContact
{
    public function __construct(
        public string $email,
        public string $firstName,
        public ?\DateTimeImmutable $lastOrderAt = null,
        public ?int $orderCount = null,
    ) {
    }
}
