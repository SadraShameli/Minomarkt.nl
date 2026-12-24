<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

use App\Core\Config\SavedOptions;
use App\ThirdParty\Newsletter\NewsletterProviderType;
use App\ThirdParty\Newsletter\NewsletterWebhookSecret;

final readonly class NewsletterOptions
{
    public function __construct(private SavedOptions $data)
    {
    }

    public function isEnabled(): bool
    {
        return !empty($this->data['newsletter_enabled']);
    }

    public function provider(): NewsletterProviderType
    {
        return NewsletterProviderType::tryFrom((string) ($this->data[NewsletterProviderType::FIELD_NAME] ?? '')) ?? NewsletterProviderType::Brevo;
    }

    public function webhookSecret(): string
    {
        return trim((string) ($this->data[NewsletterWebhookSecret::FIELD_SECRET] ?? ''));
    }

    /**
     * @param list<string> $fields
     * @return array<string, mixed>
     */
    public function only(array $fields): array
    {
        return $this->data->only($fields);
    }
}
