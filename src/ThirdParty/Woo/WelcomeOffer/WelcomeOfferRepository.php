<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\WelcomeOffer;

final class WelcomeOfferRepository
{
    private static bool $resolved = false;

    private static ?WelcomeOffer $offer = null;

    public static function current(): ?WelcomeOffer
    {
        if (!self::$resolved) {
            self::$offer = WelcomeOffer::resolve();
            self::$resolved = true;
        }

        return self::$offer;
    }
}
