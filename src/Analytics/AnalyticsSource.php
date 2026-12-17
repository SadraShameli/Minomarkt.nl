<?php

declare(strict_types=1);

namespace App\Analytics;

interface AnalyticsSource
{
    public function cacheKey(): string;

    public function title(): string;

    public function latestCompleteDay(\DateTimeImmutable $today): \DateTimeImmutable;

    /**
     * @return non-empty-list<AnalyticsMetric>
     */
    public function metrics(): array;

    public function measure(ReportPeriod $period): ?Measurement;

    /**
     * @return list<string>
     */
    public function highlights(ReportPeriod $period): array;
}
