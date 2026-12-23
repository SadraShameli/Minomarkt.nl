<?php

declare(strict_types=1);

namespace App\ThirdParty\Account;

use App\Shop\ShopFacts;

enum MagicLinkPurpose: string
{
    case Login = 'login_request';
    case CheckoutAccount = 'account_created_at_checkout';
    case NewAccount = 'new_account';

    public function subject(): string
    {
        return match ($this) {
            self::Login, self::CheckoutAccount => __('Je inloglink', 'minomarkt'),
            self::NewAccount => __('Maak je account aan', 'minomarkt'),
        };
    }

    public function introduction(): string
    {
        return match ($this) {
            self::Login => sprintf(__('Klik op de knop hieronder om in te loggen op je account bij %s.', 'minomarkt'), ShopFacts::name()),
            self::CheckoutAccount => __('Welkom! We hebben een account voor je aangemaakt. Klik op de knop hieronder om in te loggen.', 'minomarkt'),
            self::NewAccount => __('Welkom! Klik op de knop hieronder om je account aan te maken. Je bent dan meteen ingelogd.', 'minomarkt'),
        };
    }

    public function buttonLabel(): string
    {
        return match ($this) {
            self::Login, self::CheckoutAccount => __('Inloggen', 'minomarkt'),
            self::NewAccount => __('Account aanmaken', 'minomarkt'),
        };
    }

    public function confirmation(): string
    {
        return match ($this) {
            self::Login, self::CheckoutAccount => __('Je logt in als', 'minomarkt'),
            self::NewAccount => __('Je maakt een account aan voor', 'minomarkt'),
        };
    }

    public function asksConsent(): bool
    {
        return $this === self::NewAccount;
    }
}
