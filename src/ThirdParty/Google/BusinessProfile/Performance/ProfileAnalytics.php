<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Performance;

use App\Analytics\AnalyticsSource;
use App\Analytics\AnalyticsUnavailable;
use App\Analytics\Measurement;
use App\Analytics\MetricValue;
use App\Analytics\ReportPeriod;
use App\Core\Config\Section\GoogleBusinessProfileOptions;
use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\Http\GoogleTransport;
use App\ThirdParty\Google\OAuth\AccessTokenProvider;

final readonly class ProfileAnalytics implements AnalyticsSource
{
    private const int LOOKBACK_DAYS = 14;

    public function __construct(
        private GoogleBusinessProfileOptions $options,
        private GoogleTransport $transport,
        private AccessTokenProvider $tokens,
    ) {
    }

    public function cacheKey(): string
    {
        return 'profile_' . $this->options->locationId;
    }

    public function title(): string
    {
        return __('Google-bedrijfsprofiel', 'minomarkt');
    }

    public function latestCompleteDay(\DateTimeImmutable $today): \DateTimeImmutable
    {
        if (!$this->options->hasLocation()) {
            throw AnalyticsUnavailable::notConfigured(__('het Google-account-ID en locatie-ID', 'minomarkt'));
        }
        $yesterday = $today->setTime(0, 0)->modify('-1 day');

        return $this->series($yesterday->modify(sprintf('-%d days', self::LOOKBACK_DAYS)), $yesterday)->latestDate()
            ?? throw AnalyticsUnavailable::noData();
    }

    public function metrics(): array
    {
        return ProfileMetric::cases();
    }

    public function measure(ReportPeriod $period): ?Measurement
    {
        $series = $this->series($period->start, $period->end);
        if (!$series->covers($period->start, $period->end)) {
            return null;
        }

        return new Measurement(array_map(
            static fn (ProfileMetric $metric): MetricValue => new MetricValue($metric, $series->sum($metric, $period->start, $period->end)),
            ProfileMetric::cases(),
        ));
    }

    public function highlights(ReportPeriod $period): array
    {
        return [];
    }

    private function series(\DateTimeImmutable $from, \DateTimeImmutable $to): DailyMetricSeries
    {
        $operation = PerformanceOperation::ReadDailyMetrics;
        $response = $this->transport->send($operation, $operation->url($this->options, $from, $to), accessToken: $this->tokens->token());

        return DailyMetricSeries::fromResponse($response->body)
            ?? throw new GoogleRequestFailed($operation, $response->status, invalidResponse: true);
    }
}
