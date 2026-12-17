<?php

declare(strict_types=1);

namespace App\Analytics;

use App\Order\OrderStatsCompiler;

final readonly class OrderAnalytics implements AnalyticsSource
{
    public function __construct(private OrderStatsCompiler $stats)
    {
    }

    public function cacheKey(): string
    {
        return 'orders';
    }

    public function title(): string
    {
        return __('Websitebestellingen op afhaaldag', 'minomarkt');
    }

    public function latestCompleteDay(\DateTimeImmutable $today): \DateTimeImmutable
    {
        return $today->setTime(0, 0)->modify('-1 day');
    }

    public function metrics(): array
    {
        return OrderMetric::cases();
    }

    public function measure(ReportPeriod $period): Measurement
    {
        $stats = $this->stats->forRange($period->start, $period->endExclusive());

        return new Measurement([
            new MetricValue(OrderMetric::Orders, $stats->active),
            new MetricValue(OrderMetric::Revenue, $stats->revenue),
        ]);
    }

    public function highlights(ReportPeriod $period): array
    {
        return [];
    }
}
