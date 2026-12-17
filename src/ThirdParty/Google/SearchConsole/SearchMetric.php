<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\SearchConsole;

use App\Analytics\AnalyticsMetric;
use App\Analytics\MetricFormat;

enum SearchMetric: string implements AnalyticsMetric
{
    case Clicks = 'clicks';

    case Impressions = 'impressions';

    public function label(): string
    {
        return match ($this) {
            self::Clicks => __('Klikken uit Google zoeken', 'minomarkt'),
            self::Impressions => __('Vertoningen in Google zoeken', 'minomarkt'),
        };
    }

    public function format(): MetricFormat
    {
        return MetricFormat::Count;
    }
}
