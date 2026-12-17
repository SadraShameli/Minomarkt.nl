<?php

declare(strict_types=1);

namespace App\Analytics;

enum OrderMetric implements AnalyticsMetric
{
    case Orders;

    case Revenue;

    public function label(): string
    {
        return match ($this) {
            self::Orders => __('Bestellingen', 'minomarkt'),
            self::Revenue => __('Bestelwaarde', 'minomarkt'),
        };
    }

    public function format(): MetricFormat
    {
        return match ($this) {
            self::Orders => MetricFormat::Count,
            self::Revenue => MetricFormat::Money,
        };
    }
}
