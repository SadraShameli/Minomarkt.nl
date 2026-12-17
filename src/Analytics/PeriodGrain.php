<?php

declare(strict_types=1);

namespace App\Analytics;

enum PeriodGrain: string
{
    case Day = 'd';

    case Week = 'w';

    case Month = 'm';

    private const int REPORT_WEEKDAY = 4;

    private const int REPORT_MONTH_DAY = 4;

    /**
     * @return list<self>
     */
    public static function dueOn(\DateTimeImmutable $today): array
    {
        return array_values(array_filter([
            self::Day,
            (int) $today->format('N') === self::REPORT_WEEKDAY ? self::Week : null,
            (int) $today->format('j') === self::REPORT_MONTH_DAY ? self::Month : null,
        ]));
    }

    public function closedPeriod(\DateTimeImmutable $today): ReportPeriod
    {
        $today = $today->setTime(0, 0);

        return match ($this) {
            self::Day => ReportPeriod::day($today->modify('-1 day')),
            self::Week => ReportPeriod::week($today->modify('monday this week')->modify('-7 days')),
            self::Month => ReportPeriod::month($today->modify('first day of previous month')),
        };
    }

    /**
     * @return list<PeriodComparison>
     */
    public function comparisons(ReportPeriod $period): array
    {
        return match ($this) {
            self::Day => [
                new PeriodComparison(__('dag ervoor', 'minomarkt'), ReportPeriod::day($period->start->modify('-1 day'))),
                new PeriodComparison(__('zelfde dag vorige week', 'minomarkt'), ReportPeriod::day($period->start->modify('-7 days'))),
                new PeriodComparison(__('zelfde dag vorig jaar', 'minomarkt'), ReportPeriod::day($period->start->modify('-364 days'))),
            ],
            self::Week => [
                new PeriodComparison(__('week ervoor', 'minomarkt'), ReportPeriod::week($period->start->modify('-7 days'))),
                new PeriodComparison(__('zelfde week vorig jaar', 'minomarkt'), ReportPeriod::week($period->start->modify('-364 days'))),
            ],
            self::Month => [
                new PeriodComparison(__('maand ervoor', 'minomarkt'), ReportPeriod::month($period->start->modify('first day of previous month'))),
                new PeriodComparison(__('zelfde maand vorig jaar', 'minomarkt'), ReportPeriod::month($period->start->modify('-1 year'))),
            ],
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::Day => __('Dag', 'minomarkt'),
            self::Week => __('Week', 'minomarkt'),
            self::Month => __('Maand', 'minomarkt'),
        };
    }

    public static function fromArgument(string $argument): self
    {
        return self::tryFrom(strtolower(trim($argument))) ?? self::Day;
    }
}
