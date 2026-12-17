<?php

declare(strict_types=1);

namespace App\Analytics;

final readonly class MetricValue
{
    public function __construct(public AnalyticsMetric $metric, public float $value)
    {
    }
}
