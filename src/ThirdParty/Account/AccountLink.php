<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;

enum AccountLink: string
{
    case Login = 'mino_auth';
    case Email = 'mino_email_link';

    private const string TOKEN = '/^[a-f0-9]{64}$/D';

    public function minutes(): int
    {
        return match ($this) {
            self::Login => 15,
            self::Email => 60,
        };
    }

    public function page(): string
    {
        return match ($this) {
            self::Login => 'mino_inloggen',
            self::Email => 'mino_email_bevestigen',
        };
    }

    public function pageUrl(): string
    {
        return add_query_arg($this->page(), '1', (string) wc_get_page_permalink('myaccount'));
    }

    public function isPageRequested(): bool
    {
        return isset($_GET[$this->page()]);
    }

    /**
     * @param array<string, int|string> $payload
     */
    public function create(array $payload): ?string
    {
        $token = bin2hex(random_bytes(32));

        return Cache::for(CacheGroup::MagicToken, $this->minutes() * MINUTE_IN_SECONDS)->set($this->key($token), $payload) ? $token : null;
    }

    public function url(string $token): string
    {
        return add_query_arg($this->value, $token, home_url('/'));
    }

    public function isOpened(): bool
    {
        return isset($_GET[$this->value]);
    }

    public function keepOpened(): bool
    {
        $token = self::token($_GET[$this->value] ?? null);
        if ($token === null || $this->read($token) === null) {
            return false;
        }

        return $this->writeCookie($token, time() + $this->minutes() * MINUTE_IN_SECONDS);
    }

    /**
     * @return array<mixed>|null
     */
    public function payload(): ?array
    {
        $token = self::token($_COOKIE[$this->cookie()] ?? null);

        return $token !== null ? $this->read($token) : null;
    }

    /**
     * @return array<mixed>|null
     */
    public function take(): ?array
    {
        $payload = $this->payload();
        $token = self::token($_COOKIE[$this->cookie()] ?? null);
        if ($token !== null) {
            Cache::for(CacheGroup::MagicToken)->delete($this->key($token));
        }
        $this->writeCookie('', time() - YEAR_IN_SECONDS);
        unset($_COOKIE[$this->cookie()]);

        return $payload;
    }

    /**
     * @return array<mixed>|null
     */
    private function read(string $token): ?array
    {
        $payload = Cache::for(CacheGroup::MagicToken)->get($this->key($token));

        return is_array($payload) ? $payload : null;
    }

    private function key(string $token): string
    {
        return hash('sha256', $this->value . $token);
    }

    private function cookie(): string
    {
        return $this->value . '_held';
    }

    private function writeCookie(string $value, int $expires): bool
    {
        return setcookie($this->cookie(), $value, [
            'expires' => $expires,
            'path' => '/',
            'secure' => is_ssl(),
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
    }

    private static function token(mixed $value): ?string
    {
        return is_string($value) && preg_match(self::TOKEN, $value) === 1 ? $value : null;
    }
}
