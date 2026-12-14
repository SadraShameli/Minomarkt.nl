<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

final readonly class GaCookies
{
    private const string CLIENT_COOKIE = '_ga';

    private const string SESSION_COOKIE_PREFIX = '_ga_';

    private const string CLIENT_PATTERN = '/^GA\d+\.\d+\.(\d+\.\d+)$/';

    private const string SESSION_PATTERN = '/^GS\d+\.\d+\.(?:s)?(\d+)/';

    public function __construct(
        public string $clientId,
        public string $sessionId,
    ) {
    }

    public static function fromRequest(string $measurementId): self
    {
        return new self(
            self::match(self::CLIENT_COOKIE, self::CLIENT_PATTERN),
            self::match(self::SESSION_COOKIE_PREFIX . substr($measurementId, 2), self::SESSION_PATTERN),
        );
    }

    private static function match(string $cookie, string $pattern): string
    {
        $raw = $_COOKIE[$cookie] ?? null;
        if (!is_string($raw)) {
            return '';
        }

        return preg_match($pattern, sanitize_text_field(wp_unslash($raw)), $matches) === 1 ? $matches[1] : '';
    }
}
