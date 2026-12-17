<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\SearchConsole;

final readonly class SearchRow
{
    public function __construct(public string $key, public float $clicks, public float $impressions)
    {
    }

    public function value(SearchMetric $metric): float
    {
        return match ($metric) {
            SearchMetric::Clicks => $this->clicks,
            SearchMetric::Impressions => $this->impressions,
        };
    }
}
