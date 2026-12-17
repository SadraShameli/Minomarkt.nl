<?php

declare(strict_types=1);

namespace App\Analytics;

final readonly class SourceReport
{
    /**
     * @param non-empty-list<AnalyticsMetric> $metrics
     * @param list<ComparedMeasurement>       $comparisons
     * @param list<string>                    $highlights
     */
    public function __construct(
        public string $title,
        public ReportPeriod $period,
        public array $metrics,
        public Measurement $current,
        public array $comparisons,
        public array $highlights,
    ) {
    }
}
