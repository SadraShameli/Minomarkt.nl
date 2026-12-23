<?php

declare(strict_types=1);

namespace App\Legal;

enum LegalPage: string
{
    case CookiePolicy = 'cookiebeleid';
    case PrivacyPolicy = 'privacybeleid';

    public static function isAnyPresent(): bool
    {
        return array_any(self::cases(), static fn (self $page): bool => $page->isPresent());
    }

    public function isPresent(): bool
    {
        return is_page($this->value);
    }

    public function post(): \WP_Post
    {
        $page = get_page_by_path($this->value);
        if (!$page instanceof \WP_Post) {
            throw new \RuntimeException(sprintf('The page "%s" does not exist.', $this->value));
        }

        return $page;
    }

    public function url(): string
    {
        return home_url(user_trailingslashit($this->value));
    }
}
