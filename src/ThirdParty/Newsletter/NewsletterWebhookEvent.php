<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

final readonly class NewsletterWebhookEvent
{
    public function __construct(
        public NewsletterEventType $type,
        public string $email,
    ) {
    }
}
