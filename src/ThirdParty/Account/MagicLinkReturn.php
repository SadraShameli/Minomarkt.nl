<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

enum MagicLinkReturn: string
{
    case Dashboard = 'dashboard';
    case Checkout = 'checkout';

    public const REQUEST_FIELD = 'mino_return';

    public function url(): string
    {
        return match ($this) {
            self::Dashboard => (string) wc_get_account_endpoint_url('dashboard'),
            self::Checkout => (string) wc_get_checkout_url(),
        };
    }

    public function accountUrl(): string
    {
        $url = (string) wc_get_page_permalink('myaccount');

        return $this === self::Dashboard ? $url : add_query_arg(self::REQUEST_FIELD, $this->value, $url);
    }

    public static function fromRequest(): self
    {
        $raw = $_REQUEST[self::REQUEST_FIELD] ?? '';

        return self::tryFrom(is_string($raw) ? sanitize_key(wp_unslash($raw)) : '') ?? self::Dashboard;
    }
}
