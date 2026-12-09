<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\OrderSource;
use App\Order\OrderStats;
use App\Order\OrderStatsCompiler;
use App\Order\OrderStatus;
use App\Order\PaymentTotal;

final class StatsLines
{
    private const SEPARATOR = ' · ';

    private const MINUS = '−';

    private const BAR_WIDTH = 8;

    private const BAR_BLOCK = '█';

    private const BAR_EMPTY = '·';

    public static function headline(OrderStats $stats): ScreenLine
    {
        return new ScreenLine([
            TextSpan::bold(sprintf(__('%s bestelwaarde', 'minomarkt'), PlainText::price($stats->revenue))),
            new TextSpan(self::SEPARATOR . self::orderCount($stats->active) . self::SEPARATOR . sprintf(__('Gemiddeld %s per bestelling', 'minomarkt'), PlainText::price($stats->average()))),
        ], Icon::Money);
    }

    public static function paymentStatus(OrderStats $stats): ScreenLine
    {
        return ScreenLine::text(sprintf(
            __('Betaald %1$s · Terugbetaald %2$s · Nog te ontvangen %3$s', 'minomarkt'),
            PlainText::price($stats->paid),
            PlainText::price($stats->refunded),
            PlainText::price($stats->unpaid),
        ));
    }

    public static function orderCount(int $count): string
    {
        return sprintf(_n('%d bestelling', '%d bestellingen', $count, 'minomarkt'), $count);
    }

    public static function statusLine(OrderStats $stats): ScreenLine
    {
        return ScreenLine::text(implode(self::SEPARATOR, [
            Icon::Received->label(sprintf(__('%d nieuw', 'minomarkt'), $stats->count(OrderStatus::RECEIVED))),
            Icon::Preparing->label(sprintf(__('%d in bereiding', 'minomarkt'), $stats->count(OrderStatus::PREPARING))),
            Icon::Ready->label(sprintf(__('%d klaar om af te halen', 'minomarkt'), $stats->readyWaiting())),
            Icon::Warning->label(sprintf(__('%d klaar, afhaaltijd verstreken', 'minomarkt'), $stats->overdueReady)),
            Icon::Warning->label(sprintf(__('%d nog niet klaar na afhaaltijd', 'minomarkt'), $stats->overduePreparation)),
            Icon::PickedUp->label(sprintf(__('%d opgehaald', 'minomarkt'), $stats->pickedUp)),
            Icon::NoShow->label(sprintf(__('%d niet opgehaald', 'minomarkt'), $stats->noShows)),
        ]));
    }

    public static function outcomeLine(OrderStats $stats): ScreenLine
    {
        return ScreenLine::text(implode(self::SEPARATOR, [
            Icon::PickedUp->label(sprintf(__('%d opgehaald', 'minomarkt'), $stats->pickedUp)),
            Icon::NoShow->label(sprintf(__('%d niet opgehaald', 'minomarkt'), $stats->noShows)),
            Icon::Cancelled->label(sprintf(__('%d geannuleerd', 'minomarkt'), $stats->cancelled)),
            Icon::Warning->label(sprintf(__('%d klaar, afhaaltijd verstreken', 'minomarkt'), $stats->overdueReady)),
            Icon::Warning->label(sprintf(__('%d nog niet klaar na afhaaltijd', 'minomarkt'), $stats->overduePreparation)),
        ]));
    }

    public static function timesLine(OrderStats $stats): ?ScreenLine
    {
        $parts = [];
        if ($stats->firstSlot !== null && $stats->lastSlot !== null) {
            $parts[] = sprintf(__('Gepland afhalen van %1$s tot %2$s', 'minomarkt'), $stats->firstSlot, $stats->lastSlot);
        }

        $peak = array_key_first($stats->peakHours);
        if ($peak !== null) {
            $parts[] = sprintf(__('Drukste uur %1$s (%2$d)', 'minomarkt'), (string) $peak, $stats->peakHours[$peak]);
        }

        return $parts !== [] ? ScreenLine::text(implode(self::SEPARATOR, $parts), Icon::Time) : null;
    }

    public static function peakLine(OrderStats $stats): ?ScreenLine
    {
        $hours = [];
        foreach ($stats->peakHours as $hour => $count) {
            $hours[] = sprintf('%s (%d)', (string) $hour, $count);
        }

        return $hours !== [] ? ScreenLine::text(sprintf(__('Drukste uren en aantal bestellingen: %s', 'minomarkt'), implode(self::SEPARATOR, $hours)), Icon::Busy) : null;
    }

    public static function notesLine(OrderStats $stats): ?ScreenLine
    {
        return $stats->notesCount > 0
            ? ScreenLine::text(sprintf(_n('%d met een opmerking', '%d met een opmerking', $stats->notesCount, 'minomarkt'), $stats->notesCount), Icon::Note)
            : null;
    }

    public static function delta(float $current, float $previous): string
    {
        if ($previous <= 0.0) {
            return '';
        }

        $percent = (int) round((($current - $previous) / $previous) * 100);

        return ($percent >= 0 ? '+' : self::MINUS) . abs($percent) . '%';
    }

    public static function comparisonLine(OrderStats $current, OrderStats $yesterday, OrderStats $lastWeek, \DateTimeImmutable $day): ScreenLine
    {
        return new ScreenLine([TextSpan::italic(
            self::versus(sprintf(__('%1$s: %2$d bestellingen', 'minomarkt'), wp_date('l', $day->modify('-1 day')->getTimestamp()), $yesterday->active), $current, $yesterday)
            . self::SEPARATOR
            . self::versus(sprintf(__('Vorige %1$s: %2$d bestellingen', 'minomarkt'), wp_date('D', $day->modify('-7 days')->getTimestamp()), $lastWeek->active), $current, $lastWeek),
        )]);
    }

    /** @return list<ScreenLine> */
    public static function intradayComparison(OrderStatsCompiler $compiler, \DateTimeImmutable $now): array
    {
        return [
            ScreenLine::text(sprintf(__('Geboekt tegen %s, vergeleken met hetzelfde tijdstip', 'minomarkt'), wp_date('H:i', $now->getTimestamp()))),
            self::comparisonLine(
                $compiler->bookedBy($now),
                $compiler->bookedBy($now->modify('-1 day')),
                $compiler->bookedBy($now->modify('-7 days')),
                $now,
            ),
        ];
    }

    public static function periodComparisonLine(OrderStats $current, OrderStats $previous, string $previousLabel): ScreenLine
    {
        $difference = $current->active - $previous->active;
        $parts = [];

        $revenue = self::delta($current->revenue, $previous->revenue);
        if ($revenue !== '') {
            $parts[] = sprintf(__('%s bestelwaarde', 'minomarkt'), $revenue);
        }
        $parts[] = sprintf(__('%s bestellingen', 'minomarkt'), ($difference >= 0 ? '+' : self::MINUS) . abs($difference));

        return new ScreenLine([TextSpan::italic(sprintf(__('Vergeleken met de %1$s: %2$s', 'minomarkt'), $previousLabel, implode(self::SEPARATOR, $parts)))]);
    }

    private static function versus(string $label, OrderStats $current, OrderStats $previous): string
    {
        $delta = self::delta($current->revenue, $previous->revenue);

        return $delta !== '' ? sprintf(__('%1$s (%2$s bestelwaarde vergeleken met toen)', 'minomarkt'), $label, $delta) : $label;
    }

    public static function topSection(OrderStats $stats): ?ScreenSection
    {
        if ($stats->topProducts === []) {
            return null;
        }

        $lines = [];
        $rank = 0;
        foreach ($stats->topProducts as $name => $quantity) {
            $rank++;
            $lines[] = ScreenLine::text(sprintf('%d. %s × %d', $rank, (string) $name, $quantity));
        }

        return new ScreenSection(sprintf(__('Meest bestelde producten (%d)', 'minomarkt'), count($lines)), $lines);
    }

    /**
     * @return list<ScreenLine>
     */
    public static function barLines(OrderStats $stats, \DateTimeImmutable $from, int $days): array
    {
        $max = 0.0;
        foreach ($stats->days as $total) {
            $max = max($max, $total->revenue);
        }

        $lines = [];
        for ($offset = $days - 1; $offset >= 0; $offset--) {
            $day = $from->modify(sprintf('+%d days', $offset));
            $total = $stats->days[$day->format('Y-m-d')] ?? null;
            $width = $total !== null && $max > 0.0 ? max(1, (int) round(($total->revenue / $max) * self::BAR_WIDTH)) : 0;
            $bar = $width > 0 ? str_repeat(self::BAR_BLOCK, $width) : self::BAR_EMPTY;

            $lines[] = new ScreenLine([TextSpan::code(sprintf(
                '%s %s %s',
                wp_date('D j', $day->getTimestamp()),
                $bar . str_repeat(' ', max(0, self::BAR_WIDTH - mb_strlen($bar))),
                $total !== null ? sprintf('%d · %s', $total->count, PlainText::price($total->revenue)) : '—',
            ))]);
        }

        return $lines;
    }

    public static function detailSection(OrderStats $stats, bool $withStatus): ?ScreenSection
    {
        $lines = [];

        if ($stats->payments !== []) {
            $lines[] = new ScreenLine([TextSpan::bold(__('Bestelwaarde per betaalmethode', 'minomarkt'))]);
            foreach ($stats->payments as $payment) {
                $lines[] = ScreenLine::text(self::paymentLine($payment));
            }
        }

        if ($stats->sources !== []) {
            $sources = [];
            foreach ($stats->sources as $value => $count) {
                $sources[] = sprintf('%s %d', (OrderSource::tryFrom((string) $value) ?? OrderSource::Unknown)->label(), $count);
            }
            $lines[] = new ScreenLine([TextSpan::bold(__('Waar de bestellingen vandaan kwamen', 'minomarkt'))]);
            $lines[] = ScreenLine::text(implode(self::SEPARATOR, $sources));
        }

        if ($withStatus) {
            $lines[] = new ScreenLine([TextSpan::bold(__('Hoe de bestellingen zijn afgehandeld', 'minomarkt'))]);
            $lines[] = self::outcomeLine($stats);
        }

        return $lines !== [] ? new ScreenSection(__('Meer verkoopdetails', 'minomarkt'), $lines, true) : null;
    }

    private static function paymentLine(PaymentTotal $payment): string
    {
        return sprintf('%s · %s · %s totaal', $payment->method, self::orderCount($payment->count), PlainText::price($payment->total));
    }
}
