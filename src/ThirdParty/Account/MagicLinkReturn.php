<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\ThirdParty\Account\Sections\AccountEditSection;
use App\ThirdParty\Account\Sections\AddressSection;
use App\ThirdParty\Account\Sections\PreferencesSection;

enum MagicLinkReturn: string
{
    case Dashboard = 'dashboard';
    case Checkout = 'checkout';
    case Addresses = 'adressen';
    case Preferences = 'voorkeuren';
    case Details = 'gegevens';

    public const REQUEST_FIELD = 'mino_return';

    public function url(): string
    {
        return match ($this) {
            self::Dashboard => (string) wc_get_account_endpoint_url('dashboard'),
            self::Checkout => (string) wc_get_checkout_url(),
            self::Addresses => self::section(AddressSection::SLUG),
            self::Preferences => self::section(PreferencesSection::SLUG),
            self::Details => self::section(AccountEditSection::SLUG),
        };
    }

    public function accountUrl(): string
    {
        $url = (string) wc_get_page_permalink('myaccount');

        return $this === self::Dashboard ? $url : add_query_arg(self::REQUEST_FIELD, $this->value, $url);
    }

    public function signedOutUrl(): string
    {
        return add_query_arg(AuthError::PARAMETER, AuthError::SignedOut->value, $this->accountUrl());
    }

    public static function fromRequest(): self
    {
        $raw = $_REQUEST[self::REQUEST_FIELD] ?? '';

        return self::tryFrom(is_string($raw) ? sanitize_key(wp_unslash($raw)) : '') ?? self::Dashboard;
    }

    private static function section(string $slug): string
    {
        return trailingslashit((string) wc_get_page_permalink('myaccount')) . $slug . '/';
    }
}
