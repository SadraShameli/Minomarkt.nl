<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

final class AnalyticsConsent
{
    private const string STATISTICS_COOKIE = 'cmplz_statistics';

    private const string REFUSED = 'deny';

    public static function granted(): bool
    {
        $choice = isset($_COOKIE[self::STATISTICS_COOKIE]) && is_string($_COOKIE[self::STATISTICS_COOKIE])
            ? sanitize_key(wp_unslash($_COOKIE[self::STATISTICS_COOKIE]))
            : '';

        return $choice !== self::REFUSED;
    }
}
