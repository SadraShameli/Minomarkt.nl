<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

final class AnalyticsConsent
{
    private const string STATISTICS_CATEGORY = 'statistics';

    public static function granted(): bool
    {
        return function_exists('cmplz_has_consent') && cmplz_has_consent(self::STATISTICS_CATEGORY) === true;
    }
}
