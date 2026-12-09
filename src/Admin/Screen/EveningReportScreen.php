<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\OrderStats;
use App\Order\OrderStatus;

final class EveningReportScreen extends AbstractReportScreen
{
    public function route(): ScreenRoute
    {
        return ScreenRoute::EveningReport;
    }

    protected function icon(): Icon
    {
        return Icon::Evening;
    }

    protected function title(\DateTimeImmutable $today): string
    {
        return sprintf('%s · %s', __('Dagrapport bestellingen', 'minomarkt'), PlainText::date($today));
    }

    protected function sections(\DateTimeImmutable $today, OrderStats $stats): array
    {
        if ($stats->isEmpty()) {
            return [new ScreenSection(null, [self::emptyLine(__('Er waren vandaag geen bestellingen om in dit rapport op te nemen.', 'minomarkt'))])];
        }

        $sections = [new ScreenSection(null, array_values(array_filter([
            StatsLines::headline($stats),
            StatsLines::paymentStatus($stats),
            $this->comparison($stats, $today),
            StatsLines::outcomeLine($stats),
            StatsLines::peakLine($stats),
            StatsLines::notesLine($stats),
        ])))];
        $open = array_sum(array_map(static fn (string $status): int => $stats->statusCounts[$status] ?? 0, OrderStatus::activeValues()));
        $sections[] = new ScreenSection(__('Afsluiten', 'minomarkt'), [
            ScreenLine::text(sprintf(__('Contant geregistreerd na terugbetalingen %1$s · Nog contant te ontvangen %2$s', 'minomarkt'), PlainText::price($stats->cashPaid), PlainText::price($stats->cashDue))),
            ScreenLine::text(sprintf(_n('%d bestelling voor vandaag staat nog open.', '%d bestellingen voor vandaag staan nog open.', $open, 'minomarkt'), $open)),
        ]);

        $top = StatsLines::topSection($stats);
        if ($top !== null) {
            $sections[] = $top;
        }

        $detail = StatsLines::detailSection($stats, false);
        if ($detail !== null) {
            $sections[] = $detail;
        }

        return $sections;
    }

    protected function broadcastRows(): array
    {
        return [new ButtonRow([
            Button::navigate(Icon::Stats->label(__('Cijfers', 'minomarkt')), ScreenRoute::Stats),
            Button::navigate(Icon::Open->label(__('Openstaande bestellingen', 'minomarkt')), ScreenRoute::Open),
        ])];
    }
}
