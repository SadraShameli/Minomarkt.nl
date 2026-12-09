<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class GoogleOptions
{
    public const string CLIENT_ID = 'google_oauth_client_id';

    public const string CLIENT_SECRET = 'google_oauth_client_secret';

    public function __construct(public string $clientId, #[\SensitiveParameter] public string $clientSecret)
    {
    }

    public function isConfigured(): bool
    {
        return $this->clientId !== '' && $this->clientSecret !== '';
    }

    public function fingerprint(): string
    {
        return hash('sha256', $this->clientId . "\0" . $this->clientSecret . "\0" . home_url('/'));
    }
}
