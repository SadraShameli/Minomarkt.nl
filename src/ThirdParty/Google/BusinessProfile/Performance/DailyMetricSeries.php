<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Performance;

final readonly class DailyMetricSeries
{
    private const string DATE_FORMAT = 'Y-m-d';

    /**
     * @param array<string, array<string, int>> $values
     */
    private function __construct(private array $values)
    {
    }

    /**
     * @param array<string, mixed> $body
     */
    public static function fromResponse(array $body): ?self
    {
        $groups = $body['multiDailyMetricTimeSeries'] ?? [];
        if (!is_array($groups)) {
            return null;
        }

        $values = [];
        foreach ($groups as $group) {
            $series = is_array($group) ? ($group['dailyMetricTimeSeries'] ?? []) : null;
            if (!is_array($series)) {
                return null;
            }
            foreach ($series as $entry) {
                $metric = is_array($entry) && is_string($entry['dailyMetric'] ?? null) ? DailyMetric::tryFrom($entry['dailyMetric']) : null;
                $timeSeries = is_array($entry) ? ($entry['timeSeries'] ?? []) : null;
                $points = is_array($timeSeries) ? ($timeSeries['datedValues'] ?? []) : null;
                if ($metric === null || !is_array($points)) {
                    return null;
                }
                foreach ($points as $point) {
                    $date = is_array($point) ? self::date($point['date'] ?? null) : null;
                    if ($date === null) {
                        return null;
                    }
                    $value = $point['value'] ?? null;
                    if ($value === null) {
                        continue;
                    }
                    if (!is_int($value) && !(is_string($value) && ctype_digit($value))) {
                        return null;
                    }
                    $values[$date][$metric->value] = (int) $value;
                }
            }
        }

        return new self($values);
    }

    public function latestDate(): ?\DateTimeImmutable
    {
        $dates = array_keys($this->values);

        return $dates === [] ? null : new \DateTimeImmutable(max($dates), wp_timezone());
    }

    public function covers(\DateTimeImmutable $from, \DateTimeImmutable $to): bool
    {
        foreach (self::days($from, $to) as $day) {
            if (!isset($this->values[$day])) {
                return false;
            }
        }

        return true;
    }

    public function sum(ProfileMetric $metric, \DateTimeImmutable $from, \DateTimeImmutable $to): int
    {
        $total = 0;
        foreach (self::days($from, $to) as $day) {
            foreach ($metric->dailyMetrics() as $daily) {
                $total += $this->values[$day][$daily->value] ?? 0;
            }
        }

        return $total;
    }

    /**
     * @return list<string>
     */
    private static function days(\DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        $days = [];
        for ($day = $from; $day <= $to; $day = $day->modify('+1 day')) {
            $days[] = $day->format(self::DATE_FORMAT);
        }

        return $days;
    }

    private static function date(mixed $date): ?string
    {
        if (!is_array($date) || !is_int($date['year'] ?? null) || !is_int($date['month'] ?? null) || !is_int($date['day'] ?? null)) {
            return null;
        }

        return sprintf('%04d-%02d-%02d', $date['year'], $date['month'], $date['day']);
    }
}
