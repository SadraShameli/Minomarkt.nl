<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Performance;

use App\Analytics\AnalyticsMetric;
use App\Analytics\MetricFormat;

enum ProfileMetric implements AnalyticsMetric
{
    case Views;

    case DirectionRequests;

    case CallClicks;

    case WebsiteClicks;

    /**
     * @return non-empty-list<DailyMetric>
     */
    public function dailyMetrics(): array
    {
        return match ($this) {
            self::Views => [
                DailyMetric::ImpressionsMobileMaps,
                DailyMetric::ImpressionsMobileSearch,
                DailyMetric::ImpressionsDesktopMaps,
                DailyMetric::ImpressionsDesktopSearch,
            ],
            self::DirectionRequests => [DailyMetric::DirectionRequests],
            self::CallClicks => [DailyMetric::CallClicks],
            self::WebsiteClicks => [DailyMetric::WebsiteClicks],
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Views => __('Weergaven', 'minomarkt'),
            self::DirectionRequests => __('Routeverzoeken', 'minomarkt'),
            self::CallClicks => __('Klikken op bellen', 'minomarkt'),
            self::WebsiteClicks => __('Websiteklikken', 'minomarkt'),
        };
    }

    public function format(): MetricFormat
    {
        return MetricFormat::Count;
    }
}
