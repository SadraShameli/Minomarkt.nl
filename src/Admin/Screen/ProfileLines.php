<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\ThirdParty\Google\BusinessProfile\Performance\ProfileMetric;
use App\ThirdParty\Google\BusinessProfile\Performance\ProfileWeek;

final class ProfileLines
{
    private const string SEPARATOR = ' · ';

    public static function section(ProfileWeek $week): ScreenSection
    {
        return new ScreenSection(
            Icon::Stats->label(sprintf(__('Google-profiel, week %1$d (%2$s)', 'minomarkt'), (int) $week->start->format('W'), PlainText::dateSpan($week->start, $week->end()))),
            array_map(static fn (ProfileMetric $metric): ScreenLine => self::line($week, $metric), ProfileMetric::cases()),
        );
    }

    public static function unavailable(\RuntimeException $error): ScreenSection
    {
        return new ScreenSection(
            Icon::Stats->label(__('Google-profiel', 'minomarkt')),
            [ScreenLine::text(sprintf(__('Weekcijfers niet beschikbaar. %s', 'minomarkt'), $error->getMessage()), Icon::Warning)],
        );
    }

    private static function line(ProfileWeek $week, ProfileMetric $metric): ScreenLine
    {
        $total = $week->total($metric);
        $comparisons = [self::versus(__('vorige week', 'minomarkt'), $total, $week->previousTotal($metric))];
        $lastYear = $week->lastYearTotal($metric);
        if ($lastYear !== null) {
            $comparisons[] = self::versus(__('zelfde week vorig jaar', 'minomarkt'), $total, $lastYear);
        }

        return new ScreenLine([
            new TextSpan($metric->label() . ' '),
            TextSpan::bold(number_format_i18n($total)),
            new TextSpan(self::SEPARATOR . implode(self::SEPARATOR, $comparisons)),
        ]);
    }

    private static function versus(string $label, int $current, int $previous): string
    {
        $delta = StatsLines::delta($current, $previous);

        return sprintf('%s %s', $label, number_format_i18n($previous)) . ($delta !== '' ? sprintf(' (%s)', $delta) : '');
    }
}
