<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter\Brevo;

use App\ThirdParty\Newsletter\NewsletterProviderSettings;

final readonly class BrevoSettings implements NewsletterProviderSettings
{
    public function __construct(
        public string $apiKey,
        public int $listId,
    ) {
    }

    public function hasCredentials(): bool
    {
        return $this->apiKey !== '' && $this->listId > 0;
    }
}
