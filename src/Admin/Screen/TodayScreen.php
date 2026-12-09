<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\Order;
use App\Order\OrderQuery;
use App\Order\OrderStatsCompiler;

final class TodayScreen extends AbstractMenuScreen
{
    private const SEPARATOR = ' · ';

    public function __construct(private readonly OrderStatsCompiler $stats)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Today;
    }

    public function build(ScreenRequest $request): Screen
    {
        $today = self::today();
        $tab = TodayTab::fromArgument($request->argument);
        $wcOrders = OrderQuery::forSlotDay($today);
        $title = sprintf('%s · %s', __('Bestellingen voor vandaag', 'minomarkt'), PlainText::date($today));

        if ($wcOrders === []) {
            return $this->menu(Icon::Today, $title, [
                new ScreenSection(null, [self::emptyLine(__('Er staan nog geen bestellingen gepland om vandaag af te halen.', 'minomarkt'))]),
            ], [], $this->refreshRow($request, ScreenRoute::Home, $tab->value));
        }

        $stats = $this->stats->analyze($wcOrders);
        $listed = array_values(array_filter(self::wrap($wcOrders), static fn (Order $order): bool => $tab->includes($order)));
        $slice = PageSlice::of($listed, $request->page);

        $summary = [
            ScreenLine::text(implode(self::SEPARATOR, [
                StatsLines::orderCount($stats->totalCount),
                Icon::Money->label(PlainText::price($stats->revenue)),
                sprintf(__('Gemiddeld %s per bestelling', 'minomarkt'), PlainText::price($stats->average())),
            ])),
            StatsLines::statusLine($stats),
        ];
        $times = StatsLines::timesLine($stats);
        if ($times !== null) {
            $summary[] = $times;
        }

        $lines = array_map(OrderLines::listLine(...), $slice->items);
        if ($lines === []) {
            $lines[] = ScreenLine::text(__('In deze lijst staan geen bestellingen.', 'minomarkt'));
        }

        return $this->menu(
            Icon::Today,
            $title,
            [
                new ScreenSection(null, $summary),
                new ScreenSection(sprintf('%s · %d', $tab->label(), $slice->total), $lines),
                new ScreenSection(null, [ScreenLine::text($slice->items !== []
                    ? __('Tik op een bestelnummer om de bestelling te openen. Met de knoppen onderaan wissel je van lijst.', 'minomarkt')
                    : __('Kies een andere lijst met de knoppen onderaan.', 'minomarkt'))]),
            ],
            [...self::orderRows($slice->items, back: ButtonTarget::navigate($this->route(), $tab->value, $slice->page)), $this->tabRow($tab)],
            $this->refreshRow($request, ScreenRoute::Home, $tab->value),
            $slice->pagination(ScreenRoute::Today, $tab->value),
            true,
        );
    }

    private function tabRow(TodayTab $active): ButtonRow
    {
        $tabs = array_map(
            static fn (TodayTab $tab): Button => Button::navigate(
                $tab->label(),
                ScreenRoute::Today,
                $tab->value,
                0,
                $tab === $active ? ButtonTone::Primary : ButtonTone::Neutral,
            ),
            TodayTab::cases(),
        );
        $tabs[] = Button::navigate(__('Nu afhandelen', 'minomarkt'), ScreenRoute::Open, OpenFilter::Now->value);

        return new ButtonRow($tabs);
    }
}
