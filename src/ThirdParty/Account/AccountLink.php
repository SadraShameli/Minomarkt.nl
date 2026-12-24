<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

enum AccountLink: string
{
    case Login = 'mino_auth';
    case Email = 'mino_email_link';
    case Undo = 'mino_email_undo';

    private const int LONGEST_COOKIE_MINUTES = 60;

    private const string USED = 'used-';

    private const string TOKEN = '/^[a-f0-9]{64}$/D';

    public function minutes(): int
    {
        return match ($this) {
            self::Login => 15,
            self::Email => 60,
            self::Undo => 7 * 24 * 60,
        };
    }

    public function page(): string
    {
        return match ($this) {
            self::Login => 'mino_inloggen',
            self::Email => 'mino_email_bevestigen',
            self::Undo => 'mino_was_ik_niet',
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

        return $this->store()->put($this->key($token), $payload, $this->minutes() * MINUTE_IN_SECONDS) ? $token : null;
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
            if ($token === null || !$this->isMarkedUsed($token)) {
                $this->writeCookie('', time() - YEAR_IN_SECONDS);
                unset($_COOKIE[$this->cookie()]);
            }

            return false;
        }

        return $this->writeCookie($token, time() + $this->cookieSeconds());
    }

    public function openPage(): never
    {
        nocache_headers();
        header('Referrer-Policy: no-referrer');
        $this->keepOpened();
        wp_safe_redirect($this->pageUrl());
        exit;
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
            $this->store()->forget($this->key($token));
            $this->writeCookie($this->usedMark($token), time() + $this->cookieSeconds());
            unset($_COOKIE[$this->cookie()]);
        }

        return $payload;
    }

    public function wasUsed(): bool
    {
        $held = $_COOKIE[$this->cookie()] ?? null;

        return is_string($held) && str_starts_with($held, self::USED);
    }

    public static function usedMessage(): string
    {
        return __('Deze link is al gebruikt. Je e-mailadres staat bij je gegevens.', 'minomarkt');
    }

    private function isMarkedUsed(string $token): bool
    {
        return ($_COOKIE[$this->cookie()] ?? null) === $this->usedMark($token);
    }

    private function usedMark(string $token): string
    {
        return self::USED . substr($this->key($token), 0, 16);
    }

    /**
     * @return array<mixed>|null
     */
    private function read(string $token): ?array
    {
        return $this->store()->get($this->key($token));
    }

    private function cookieSeconds(): int
    {
        return min(self::LONGEST_COOKIE_MINUTES, $this->minutes()) * MINUTE_IN_SECONDS;
    }

    private function store(): AccountLinkStore
    {
        return match ($this) {
            self::Login, self::Email => new CachedLinkStore(),
            self::Undo => new CustomerLinkStore(),
        };
    }

    private function key(string $token): string
    {
        return hash('sha256', $this->value . $token);
    }

    public function cookie(): string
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
