<?php

declare(strict_types=1);

namespace App\Analytics;

final readonly class Measurement
{
    /**
     * @param list<MetricValue> $values
     */
    public function __construct(private array $values)
    {
    }

    public function value(AnalyticsMetric $metric): float
    {
        foreach ($this->values as $value) {
            if ($value->metric === $metric) {
                return $value->value;
            }
        }

        return 0.0;
    }
}
