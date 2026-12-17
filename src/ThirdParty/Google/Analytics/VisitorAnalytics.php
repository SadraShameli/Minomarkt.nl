<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\Analytics;

use App\Analytics\AnalyticsSource;
use App\Analytics\AnalyticsUnavailable;
use App\Analytics\Measurement;
use App\Analytics\MetricValue;
use App\Analytics\ReportPeriod;
use App\Core\Config\Section\GoogleReportOptions;
use App\ThirdParty\Google\Analytics\Payload\BatchRunReportsRequest;
use App\ThirdParty\Google\Analytics\Payload\DateRange;
use App\ThirdParty\Google\Analytics\Payload\FieldName;
use App\ThirdParty\Google\Analytics\Payload\RunReportRequest;
use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\Http\GoogleTransport;
use App\ThirdParty\Google\OAuth\AccessTokenProvider;

final readonly class VisitorAnalytics implements AnalyticsSource
{
    public function __construct(
        private GoogleReportOptions $options,
        private GoogleTransport $transport,
        private AccessTokenProvider $tokens,
    ) {
    }

    public function cacheKey(): string
    {
        return 'visitors_' . $this->options->propertyId;
    }

    public function title(): string
    {
        return __('Websitebezoek (Google Analytics)', 'minomarkt');
    }

    public function latestCompleteDay(\DateTimeImmutable $today): \DateTimeImmutable
    {
        if (!$this->options->hasProperty()) {
            throw AnalyticsUnavailable::notConfigured(__('het GA4-property-ID', 'minomarkt'));
        }

        return $today->setTime(0, 0)->modify('-1 day');
    }

    public function metrics(): array
    {
        return VisitorMetric::cases();
    }

    public function measure(ReportPeriod $period): Measurement
    {
        $range = new DateRange($period);
        $operation = AnalyticsOperation::RunReports;
        $response = $this->transport->send($operation, $operation->url($this->options->propertyId), new BatchRunReportsRequest([
            new RunReportRequest($range, [new FieldName('activeUsers'), new FieldName('sessions')]),
            new RunReportRequest($range, [new FieldName('sessions')], [new FieldName('sessionSource'), new FieldName('sessionMedium'), new FieldName('sessionCampaignName')]),
        ]), $this->tokens->token());

        $reports = $response->body['reports'] ?? null;
        if (!is_array($reports) || count($reports) !== 2) {
            throw new GoogleRequestFailed($operation, $response->status, invalidResponse: true);
        }
        $totals = self::rows($reports[0], $operation, $response->status);
        $channels = array_fill_keys(array_map(static fn (VisitorMetric $metric): string => $metric->name, VisitorMetric::channels()), 0.0);
        foreach (self::rows($reports[1], $operation, $response->status) as [$dimensions, $metrics]) {
            $channels[VisitorMetric::channel($dimensions[0] ?? '', $dimensions[1] ?? '', $dimensions[2] ?? '')->name] += $metrics[0] ?? 0.0;
        }

        return new Measurement([
            new MetricValue(VisitorMetric::Visitors, $totals[0][1][0] ?? 0.0),
            new MetricValue(VisitorMetric::Sessions, $totals[0][1][1] ?? 0.0),
            ...array_map(static fn (VisitorMetric $metric): MetricValue => new MetricValue($metric, $channels[$metric->name]), VisitorMetric::channels()),
        ]);
    }

    public function highlights(ReportPeriod $period): array
    {
        return [];
    }

    /**
     * @return list<array{0: list<string>, 1: list<float>}>
     */
    private static function rows(mixed $report, AnalyticsOperation $operation, int $status): array
    {
        $rows = is_array($report) ? ($report['rows'] ?? []) : null;
        if (!is_array($rows)) {
            throw new GoogleRequestFailed($operation, $status, invalidResponse: true);
        }

        $parsed = [];
        foreach ($rows as $row) {
            if (!is_array($row)) {
                throw new GoogleRequestFailed($operation, $status, invalidResponse: true);
            }
            $dimensions = [];
            foreach (is_array($row['dimensionValues'] ?? null) ? $row['dimensionValues'] : [] as $cell) {
                $dimensions[] = is_array($cell) && is_string($cell['value'] ?? null) ? $cell['value'] : '';
            }
            $metrics = [];
            foreach (is_array($row['metricValues'] ?? null) ? $row['metricValues'] : [] as $cell) {
                $value = is_array($cell) ? ($cell['value'] ?? null) : null;
                if (!is_string($value) || !is_numeric($value)) {
                    throw new GoogleRequestFailed($operation, $status, invalidResponse: true);
                }
                $metrics[] = (float) $value;
            }
            $parsed[] = [$dimensions, $metrics];
        }

        return $parsed;
    }
}
