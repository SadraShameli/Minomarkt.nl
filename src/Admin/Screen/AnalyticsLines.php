<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Analytics\AnalyticsMetric;
use App\Analytics\ComparedMeasurement;
use App\Analytics\MetricFormat;
use App\Analytics\PeriodComparison;
use App\Analytics\PeriodGrain;
use App\Analytics\ReportPeriod;
use App\Analytics\SourceFailure;
use App\Analytics\SourceReport;

final class AnalyticsLines
{
    private const string SEPARATOR = ' · ';

    private const string MISSING = '–';

    public static function title(PeriodGrain $grain, \DateTimeImmutable $today): string
    {
        $period = $grain->closedPeriod($today);

        return match ($grain) {
            PeriodGrain::Day => __('Cijfers van de laatste volledige dag', 'minomarkt'),
            PeriodGrain::Week => sprintf(__('Weekcijfers, week %1$d (%2$s)', 'minomarkt'), (int) $period->start->format('W'), PlainText::dateSpan($period->start, $period->end)),
            PeriodGrain::Month => sprintf(__('Maandcijfers, %s', 'minomarkt'), (string) wp_date('F Y', $period->start->getTimestamp())),
        };
    }

    /**
     * @param list<SourceReport|SourceFailure> $reports
     * @return list<ScreenSection>
     */
    public static function sections(PeriodGrain $grain, \DateTimeImmutable $today, array $reports): array
    {
        $legend = array_map(static fn (PeriodComparison $comparison): string => $comparison->label, $grain->comparisons($grain->closedPeriod($today)));
        $sections = [new ScreenSection(null, [new ScreenLine([TextSpan::italic(sprintf(__('Per cijfer vergeleken met: %s', 'minomarkt'), implode(self::SEPARATOR, $legend)))])])];
        foreach ($reports as $report) {
            $sections[] = $report instanceof SourceReport ? self::section($report) : self::failure($report);
        }

        return $sections;
    }

    private static function section(SourceReport $report): ScreenSection
    {
        $heading = $report->period->grain === PeriodGrain::Day
            ? sprintf('%s · %s', $report->title, self::day($report->period))
            : $report->title;
        $lines = array_map(static fn (AnalyticsMetric $metric): ScreenLine => self::line($report, $metric), $report->metrics);
        foreach ($report->highlights as $highlight) {
            $lines[] = new ScreenLine([TextSpan::italic($highlight)]);
        }

        return new ScreenSection(Icon::Stats->label($heading), $lines);
    }

    private static function failure(SourceFailure $failure): ScreenSection
    {
        return new ScreenSection(
            Icon::Stats->label($failure->title),
            [ScreenLine::text(sprintf(__('Niet beschikbaar. %s', 'minomarkt'), $failure->reason), Icon::Warning)],
        );
    }

    private static function line(SourceReport $report, AnalyticsMetric $metric): ScreenLine
    {
        $current = $report->current->value($metric);
        $comparisons = array_map(
            static fn (ComparedMeasurement $compared): string => self::versus($metric, $current, $compared),
            $report->comparisons,
        );

        return new ScreenLine([
            new TextSpan($metric->label() . ' '),
            TextSpan::bold(self::format($metric, $current)),
            new TextSpan($comparisons !== [] ? self::SEPARATOR . implode(self::SEPARATOR, $comparisons) : ''),
        ]);
    }

    private static function versus(AnalyticsMetric $metric, float $current, ComparedMeasurement $compared): string
    {
        if ($compared->measurement === null) {
            return self::MISSING;
        }
        $previous = $compared->measurement->value($metric);
        $delta = StatsLines::delta($current, $previous);

        return self::format($metric, $previous) . ($delta !== '' ? sprintf(' (%s)', $delta) : '');
    }

    private static function format(AnalyticsMetric $metric, float $value): string
    {
        return match ($metric->format()) {
            MetricFormat::Count => number_format_i18n($value),
            MetricFormat::Money => PlainText::price($value),
        };
    }

    private static function day(ReportPeriod $period): string
    {
        return (string) wp_date('l j M', $period->start->getTimestamp());
    }
}
