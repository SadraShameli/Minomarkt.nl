<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

use App\Core\EnvironmentType;

final class Measuring
{
    public const string TEST_CONSTANT = 'MINO_MEASURE_HERE';

    private const string SHOP_HOST = 'minomarkt.nl';

    public static function isOn(): bool
    {
        if (defined(self::TEST_CONSTANT) && constant(self::TEST_CONSTANT) === true) {
            return true;
        }

        return EnvironmentType::current() === EnvironmentType::Production
            && parse_url(home_url(), PHP_URL_HOST) === self::SHOP_HOST;
    }
}
