<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\SearchConsole;

use App\Analytics\AnalyticsSource;
use App\Analytics\AnalyticsUnavailable;
use App\Analytics\Measurement;
use App\Analytics\MetricValue;
use App\Analytics\ReportPeriod;
use App\Core\Config\Section\GoogleReportOptions;
use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\Http\GoogleTransport;
use App\ThirdParty\Google\OAuth\AccessTokenProvider;

final readonly class SearchAnalytics implements AnalyticsSource
{
    private const int LOOKBACK_DAYS = 10;

    private const int TOP_QUERIES = 3;

    public function __construct(
        private GoogleReportOptions $options,
        private GoogleTransport $transport,
        private AccessTokenProvider $tokens,
    ) {
    }

    public function cacheKey(): string
    {
        return 'search_' . md5($this->options->searchConsoleSite);
    }

    public function title(): string
    {
        return __('Google zoeken (Search Console)', 'minomarkt');
    }

    public function latestCompleteDay(\DateTimeImmutable $today): \DateTimeImmutable
    {
        if (!$this->options->hasSearchConsoleSite()) {
            throw AnalyticsUnavailable::notConfigured(__('de Search Console-property', 'minomarkt'));
        }
        $yesterday = $today->setTime(0, 0)->modify('-1 day');
        $rows = $this->query(new SearchAnalyticsQuery(
            $yesterday->modify(sprintf('-%d days', self::LOOKBACK_DAYS))->format('Y-m-d'),
            $yesterday->format('Y-m-d'),
            SearchDimension::Date,
        ));
        $dates = array_map(static fn (SearchRow $row): string => $row->key, $rows);
        if ($dates === []) {
            throw AnalyticsUnavailable::noData();
        }

        return new \DateTimeImmutable(max($dates), wp_timezone());
    }

    public function metrics(): array
    {
        return SearchMetric::cases();
    }

    public function measure(ReportPeriod $period): Measurement
    {
        $total = $this->query(new SearchAnalyticsQuery($period->startDate(), $period->endDate()))[0] ?? null;

        return new Measurement(array_map(
            static fn (SearchMetric $metric): MetricValue => new MetricValue($metric, $total?->value($metric) ?? 0.0),
            SearchMetric::cases(),
        ));
    }

    public function highlights(ReportPeriod $period): array
    {
        $rows = $this->query(new SearchAnalyticsQuery($period->startDate(), $period->endDate(), SearchDimension::Query, self::TOP_QUERIES));

        return $rows === [] ? [] : [sprintf(
            __('Meest geklikte zoekopdrachten: %s', 'minomarkt'),
            implode(' · ', array_map(static fn (SearchRow $row): string => sprintf('%s (%s)', $row->key, number_format_i18n($row->clicks)), $rows)),
        )];
    }

    /**
     * @return list<SearchRow>
     */
    private function query(SearchAnalyticsQuery $query): array
    {
        $operation = SearchConsoleOperation::QueryAnalytics;
        $response = $this->transport->send($operation, $operation->url($this->options->searchConsoleSite), $query, $this->tokens->token());
        $rows = $response->body['rows'] ?? [];
        if (!is_array($rows)) {
            throw new GoogleRequestFailed($operation, $response->status, invalidResponse: true);
        }

        $parsed = [];
        foreach ($rows as $row) {
            $keys = is_array($row) ? ($row['keys'] ?? []) : null;
            $clicks = is_array($row) ? ($row['clicks'] ?? null) : null;
            $impressions = is_array($row) ? ($row['impressions'] ?? null) : null;
            if (!is_array($keys) || !is_numeric($clicks) || !is_numeric($impressions)) {
                throw new GoogleRequestFailed($operation, $response->status, invalidResponse: true);
            }
            $parsed[] = new SearchRow(is_string($keys[0] ?? null) ? $keys[0] : '', (float) $clicks, (float) $impressions);
        }

        return $parsed;
    }
}
