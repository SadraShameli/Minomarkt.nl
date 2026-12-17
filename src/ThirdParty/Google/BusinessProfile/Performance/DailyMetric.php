<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Performance;

enum DailyMetric: string
{
    case ImpressionsMobileMaps = 'BUSINESS_IMPRESSIONS_MOBILE_MAPS';

    case ImpressionsMobileSearch = 'BUSINESS_IMPRESSIONS_MOBILE_SEARCH';

    case ImpressionsDesktopMaps = 'BUSINESS_IMPRESSIONS_DESKTOP_MAPS';

    case ImpressionsDesktopSearch = 'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH';

    case DirectionRequests = 'BUSINESS_DIRECTION_REQUESTS';

    case CallClicks = 'CALL_CLICKS';

    case WebsiteClicks = 'WEBSITE_CLICKS';
}
