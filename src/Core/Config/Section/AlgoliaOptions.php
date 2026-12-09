<?php

declare(strict_types=1);

namespace App\Core\Config\Section;

final readonly class AlgoliaOptions
{
    public const string ENABLED = 'algolia_enabled';

    public const string APP_ID = 'algolia_app_id';

    public const string SEARCH_API_KEY = 'algolia_search_api_key';

    public const string ADMIN_API_KEY = 'algolia_admin_api_key';

    /**
     * @param array<string, mixed> $data
     */
    public function __construct(private array $data)
    {
    }

    public function isEnabled(): bool
    {
        return !empty($this->data[self::ENABLED]);
    }

    public function appId(): string
    {
        return $this->text(self::APP_ID);
    }

    public function searchApiKey(): string
    {
        return $this->text(self::SEARCH_API_KEY);
    }

    public function adminApiKey(): string
    {
        return $this->text(self::ADMIN_API_KEY);
    }

    public function canSearch(): bool
    {
        return $this->isEnabled() && $this->appId() !== '' && $this->searchApiKey() !== '';
    }

    public function canIndex(): bool
    {
        return $this->isEnabled() && $this->appId() !== '' && $this->adminApiKey() !== '';
    }

    public function fingerprint(): string
    {
        return md5(implode('|', [$this->isEnabled() ? '1' : '0', $this->appId(), $this->adminApiKey()]));
    }

    private function text(string $field): string
    {
        $value = $this->data[$field] ?? '';

        return is_string($value) ? trim($value) : '';
    }
}
