<?php

declare(strict_types=1);

namespace App\Analytics;

use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\OAuth\GoogleAuthorizationFailed;

final readonly class AnalyticsDigest
{
    /**
     * @param list<AnalyticsSource> $sources
     */
    public function __construct(private array $sources)
    {
    }

    /**
     * @return list<SourceReport|SourceFailure>
     */
    public function reports(PeriodGrain $grain, \DateTimeImmutable $today): array
    {
        $store = Cache::for(CacheGroup::Analytics, DAY_IN_SECONDS);
        $reports = [];
        foreach ($this->sources as $source) {
            $key = implode('_', [$source->cacheKey(), $grain->value, $today->format('Y-m-d')]);
            $cached = $store->get($key);
            if ($cached instanceof SourceReport) {
                $reports[] = $cached;

                continue;
            }

            try {
                $report = $this->report($source, $grain, $today);
            } catch (AnalyticsUnavailable|GoogleAuthorizationFailed|GoogleRequestFailed $exception) {
                $reports[] = new SourceFailure($source->title(), $exception->getMessage());

                continue;
            }
            $store->set($key, $report);
            $reports[] = $report;
        }

        return $reports;
    }

    private function report(AnalyticsSource $source, PeriodGrain $grain, \DateTimeImmutable $today): SourceReport
    {
        $latest = $source->latestCompleteDay($today);
        $period = $grain === PeriodGrain::Day ? ReportPeriod::day($latest) : $grain->closedPeriod($today);
        if (!$period->endsBy($latest)) {
            throw AnalyticsUnavailable::incomplete();
        }
        $current = $source->measure($period) ?? throw AnalyticsUnavailable::incomplete();

        return new SourceReport(
            $source->title(),
            $period,
            $source->metrics(),
            $current,
            array_map(
                static fn (PeriodComparison $comparison): ComparedMeasurement => new ComparedMeasurement($comparison, $source->measure($comparison->period)),
                $grain->comparisons($period),
            ),
            $source->highlights($period),
        );
    }
}
