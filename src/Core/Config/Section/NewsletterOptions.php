<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

use App\ThirdParty\Newsletter\NewsletterProviderType;
use App\ThirdParty\Newsletter\NewsletterWebhookSecret;

final readonly class NewsletterOptions
{
    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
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
     * @return array<string, mixed>
     */
    public function rawData(): array
    {
        return $this->data;
    }
}
