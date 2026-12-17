<?php

declare(strict_types=1);

namespace App\Analytics;

interface AnalyticsMetric
{
    public function label(): string;

    public function format(): MetricFormat;
}
