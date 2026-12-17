<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Performance;

final readonly class ProfileWeek
{
    public const int SAME_WEEKDAY_LAST_YEAR_DAYS = 364;

    public function __construct(
        public \DateTimeImmutable $start,
        private DailyMetricSeries $recent,
        private DailyMetricSeries $lastYear,
    ) {
    }

    public function end(): \DateTimeImmutable
    {
        return $this->start->modify('+6 days');
    }

    public function total(ProfileMetric $metric): int
    {
        return $this->recent->sum($metric, $this->start, $this->end());
    }

    public function previousTotal(ProfileMetric $metric): int
    {
        return $this->recent->sum($metric, $this->start->modify('-7 days'), $this->start->modify('-1 day'));
    }

    public function lastYearTotal(ProfileMetric $metric): ?int
    {
        $start = self::lastYearStart($this->start);
        $end = $start->modify('+6 days');

        return $this->lastYear->covers($start, $end) ? $this->lastYear->sum($metric, $start, $end) : null;
    }

    public static function lastYearStart(\DateTimeImmutable $start): \DateTimeImmutable
    {
        return $start->modify(sprintf('-%d days', self::SAME_WEEKDAY_LAST_YEAR_DAYS));
    }
}
