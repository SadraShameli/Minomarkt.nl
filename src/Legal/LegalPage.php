<?php

declare(strict_types=1);

namespace App\Legal;

use App\Addresses\SitePage;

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
        return $this->page()->isCurrent();
    }

    public function post(): \WP_Post
    {
        return $this->page()->post();
    }

    public function url(): string
    {
        return $this->page()->url();
    }

    private function page(): SitePage
    {
        return match ($this) {
            self::CookiePolicy => SitePage::CookiePolicy,
            self::PrivacyPolicy => SitePage::PrivacyPolicy,
        };
    }
}
