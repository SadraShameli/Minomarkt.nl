<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile;

use App\Core\Config\Section\GoogleBusinessProfileOptions;
use App\Core\Http\HttpBodyFormat;
use App\ThirdParty\Google\Http\GoogleOperation as GoogleOperationContract;

enum MenuOperation: string implements GoogleOperationContract
{
    case ReadEligibility = 'locatie controleren';

    case ReadMenus = 'menukaart lezen';

    case UpdateMenus = 'menukaart bijwerken';

    public function label(): string
    {
        return $this->value;
    }

    public function method(): string
    {
        return match ($this) {
            self::ReadEligibility, self::ReadMenus => 'GET',
            self::UpdateMenus => 'PATCH',
        };
    }

    public function url(GoogleBusinessProfileOptions $options): string
    {
        return match ($this) {
            self::ReadEligibility => 'https://mybusinessbusinessinformation.googleapis.com/v1/' . $options->locationName() . '?readMask=name,metadata',
            self::ReadMenus => 'https://mybusiness.googleapis.com/v4/' . $options->menuName(),
            self::UpdateMenus => 'https://mybusiness.googleapis.com/v4/' . $options->menuName() . '?updateMask=menus',
        };
    }

    public function bodyFormat(): HttpBodyFormat
    {
        return HttpBodyFormat::Json;
    }
}
