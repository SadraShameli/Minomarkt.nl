<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

final readonly class GaCookies
{
    private const string CLIENT_COOKIE = '_ga';

    private const string SESSION_COOKIE_PREFIX = '_ga_';

    public const string VISITOR_PATTERN = '^GA\d+\.\d+\.(\d+\.\d+)$';

    private const string CLIENT_PATTERN = '/' . self::VISITOR_PATTERN . '/D';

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

    public static function clientIdIn(string $cookie): string
    {
        return self::read($cookie, self::CLIENT_PATTERN);
    }

    private static function match(string $cookie, string $pattern): string
    {
        $raw = $_COOKIE[$cookie] ?? null;

        return is_string($raw) ? self::read(sanitize_text_field(wp_unslash($raw)), $pattern) : '';
    }

    private static function read(string $value, string $pattern): string
    {
        return preg_match($pattern, $value, $matches) === 1 ? $matches[1] : '';
    }
}
