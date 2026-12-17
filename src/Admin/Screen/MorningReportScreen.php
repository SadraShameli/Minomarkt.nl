<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\OrderStats;
use App\Order\OrderStatsCompiler;
use App\Order\Order;
use App\Order\OrderQuery;
use App\Product\Availability\AvailabilityCatalog;
use App\Product\Availability\AvailabilityTarget;
use App\ThirdParty\Google\BusinessProfile\Performance\ProfileInsights;
use App\ThirdParty\Google\BusinessProfile\Performance\ProfileWeekUnavailable;
use App\ThirdParty\Google\Http\GoogleRequestFailed;
use App\ThirdParty\Google\OAuth\GoogleAuthorizationFailed;
use App\ThirdParty\Pickup\SlotEngine;

final class MorningReportScreen extends AbstractReportScreen
{
    private const UNAVAILABLE_LIMIT = 15;

    private const PROFILE_WEEKDAY = 4;

    /**
     * @param \Closure(): ProfileInsights $insights
     */
    public function __construct(
        OrderStatsCompiler $stats,
        private readonly AvailabilityCatalog $availability,
        private readonly SlotEngine $slots,
        private readonly \Closure $insights,
    ) {
        parent::__construct($stats);
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::MorningReport;
    }

    protected function icon(): Icon
    {
        return Icon::Morning;
    }

    protected function title(\DateTimeImmutable $today): string
    {
        return sprintf('%s · %s', __('Goedemorgen', 'minomarkt'), PlainText::date($today));
    }

    protected function sections(\DateTimeImmutable $today, OrderStats $stats): array
    {
        $window = $this->slots->pickupWindow($today);
        $lines = [
            $window !== null
                ? ScreenLine::text(sprintf(__('Afhalen kan vandaag tussen %1$s en %2$s.', 'minomarkt'), $window->open, $window->close), Icon::Time)
                : ScreenLine::text(__('Vandaag is afhalen gesloten.', 'minomarkt'), Icon::Locked),
        ];

        if ($stats->active === 0) {
            $lines[] = self::emptyLine(__('Nog geen bestellingen voor vandaag.', 'minomarkt'));
        } else {
            $lines[] = new ScreenLine([
                TextSpan::bold(StatsLines::orderCount($stats->active)),
                new TextSpan(' · ' . sprintf(__('%s bestelwaarde voor afhalen vandaag', 'minomarkt'), PlainText::price($stats->revenue))),
            ], Icon::Money);
            array_push($lines, ...StatsLines::intradayComparison($this->stats, self::now()));
            array_push($lines, ...array_values(array_filter([StatsLines::peakLine($stats), StatsLines::notesLine($stats)])));
        }

        $sections = [new ScreenSection(null, $lines)];
        $now = self::now();
        $through = $now->modify('+2 hours');
        $wave = array_values(array_filter(self::wrap(OrderQuery::activeOpen()), static function (Order $order) use ($now, $through): bool {
            $start = $order->slotStart();

            return $start !== null && $start >= $now && $start < $through;
        }));
        $sections[] = new ScreenSection(__('Afhalen in de komende twee uur', 'minomarkt'), $wave === []
            ? [ScreenLine::text(__('Geen afhaalmomenten gepland.', 'minomarkt'))]
            : [
                ScreenLine::text(StatsLines::orderCount(count($wave))),
                ...array_map(static fn (Order $order): ScreenLine => ScreenLine::text(sprintf('#%s · %s', $order->number(), OrderLines::slot($order))), array_slice($wave, 0, 3)),
            ]);

        $off = $this->availability->unavailable();
        if ($off !== []) {
            $names = array_map(static fn (AvailabilityTarget $target): string => $target->label, array_slice($off, 0, self::UNAVAILABLE_LIMIT));
            $hidden = count($off) - count($names);
            $sections[] = new ScreenSection(
                Icon::Off->label(sprintf(__('Niet bestelbaar op de website (%d)', 'minomarkt'), count($off))),
                [
                    ScreenLine::text(implode(' · ', $names) . ($hidden > 0 ? ' ' . sprintf(__('en %d meer', 'minomarkt'), $hidden) : '')),
                    new ScreenLine([TextSpan::italic(__('Controleer of deze producten en opties ook op Thuisbezorgd uitstaan.', 'minomarkt'))]),
                ],
            );
        }

        if ((int) $today->format('N') === self::PROFILE_WEEKDAY) {
            array_push($sections, ...$this->profileSections($today));
        }

        return $sections;
    }

    /**
     * @return list<ScreenSection>
     */
    private function profileSections(\DateTimeImmutable $today): array
    {
        try {
            $week = ($this->insights)()->latestWeek($today);
        } catch (GoogleAuthorizationFailed|GoogleRequestFailed|ProfileWeekUnavailable $exception) {
            return [ProfileLines::unavailable($exception)];
        }

        return $week !== null ? [ProfileLines::section($week)] : [];
    }

    protected function broadcastRows(): array
    {
        $off = count($this->availability->unavailable());

        return [new ButtonRow([
            Button::navigate(Icon::Today->label(__('Nu afhandelen', 'minomarkt')), ScreenRoute::Open, OpenFilter::Now->value),
            Button::navigate(Icon::On->label($off > 0 ? sprintf(__('Voorraad (%d uitgeschakeld)', 'minomarkt'), $off) : __('Voorraad', 'minomarkt')), ScreenRoute::Stock),
        ])];
    }
}
