<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;
use App\Order\Order;
use App\Order\OrderQuery;
use App\Order\OrderStatsCompiler;
use App\Order\OrderStatus;
use App\Product\Availability\AvailabilityCatalog;
use App\ThirdParty\Pickup\SlotEngine;

final class HomeScreen extends AbstractMenuScreen
{
    private const SEPARATOR = ' · ';

    public function __construct(
        private readonly OrderStatsCompiler $stats,
        private readonly AvailabilityCatalog $availability,
        private readonly SlotEngine $slots,
    ) {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Home;
    }

    public function build(ScreenRequest $request): Screen
    {
        $now = self::now();
        $today = self::today();
        $stats = $this->stats->forDay($today);
        $open = self::wrap(OrderQuery::activeOpen());
        $late = count(array_filter($open, static fn (Order $order): bool => self::isLate($order, $now)));
        $off = count($this->availability->unavailable());
        $window = $this->slots->pickupWindow($today);

        $lines = [
            $window !== null
                ? new ScreenLine([new TextSpan(__('Afhaaltijden vandaag: ', 'minomarkt')), TextSpan::bold($window->label())], Icon::Time)
                : new ScreenLine([TextSpan::bold(__('Vandaag is afhalen gesloten.', 'minomarkt'))], Icon::Locked),
        ];
        $orders = [
            ScreenLine::text(sprintf(__('%d nieuw', 'minomarkt'), $stats->count(OrderStatus::RECEIVED)), Icon::Received),
            ScreenLine::text(sprintf(__('%d in bereiding', 'minomarkt'), $stats->count(OrderStatus::PREPARING)), Icon::Preparing),
            ScreenLine::text(sprintf(__('%d klaar om af te halen', 'minomarkt'), $stats->readyWaiting()), Icon::Ready),
        ];

        $warnings = [];
        if ($late > 0) {
            $warnings[] = Icon::Warning->label(sprintf(_n('%d bestelling is over de afhaaltijd heen', '%d bestellingen zijn over de afhaaltijd heen', $late, 'minomarkt'), $late));
        }
        if ($off > 0) {
            $warnings[] = Icon::Off->label(sprintf(_n('%d product of optie staat uit op de website', '%d producten of opties staan uit op de website', $off, 'minomarkt'), $off));
        }
        if ($warnings !== []) {
            $lines[] = ScreenLine::text(implode(self::SEPARATOR, $warnings));
        }

        return $this->invokerOnly(
            sprintf('%s · %s', __('Mino-teammenu', 'minomarkt'), PlainText::dateTime($now)),
            Icon::Home,
            [
                new ScreenSection(null, $lines),
                new ScreenSection(__('Bestellingen voor vandaag', 'minomarkt'), $orders),
                new ScreenSection(null, [ScreenLine::text(__('Tik op een knop om bestellingen te bekijken, iets op te zoeken of de beschikbaarheid op de website aan te passen.', 'minomarkt'))]),
            ],
            $this->rows($request, count($open), $off),
            new ButtonRow([
                Button::navigate(Icon::Help->label(__('Hulp', 'minomarkt')), ScreenRoute::Help),
                Button::dismiss(Icon::Close->label(__('Sluiten', 'minomarkt'))),
            ]),
        );
    }

    /**
     * @return list<ButtonRow>
     */
    private function rows(ScreenRequest $request, int $open, int $off): array
    {
        $rows = [
            new ButtonRow([
                Button::navigate(Icon::Today->label(__('Nu afhandelen', 'minomarkt')), ScreenRoute::Open, OpenFilter::Now->value, tone: ButtonTone::Primary),
                Button::navigate(Icon::Open->label(sprintf(__('Openstaand (%d)', 'minomarkt'), $open)), ScreenRoute::Open),
            ]),
            new ButtonRow([
                Button::navigate(Icon::Search->label(__('Zoeken', 'minomarkt')), ScreenRoute::Search),
                Button::navigate(Icon::On->label($off > 0 ? sprintf(__('Voorraad (%d uit)', 'minomarkt'), $off) : __('Voorraad', 'minomarkt')), ScreenRoute::Stock),
            ]),
            new ButtonRow([
                Button::navigate(Icon::Today->label(__('Vandaag', 'minomarkt')), ScreenRoute::Today),
                Button::navigate(Icon::Time->label(__('Afhaaltijden', 'minomarkt')), ScreenRoute::Pickup),
                Button::navigate(Icon::Stats->label(__('Verkoopcijfers', 'minomarkt')), ScreenRoute::Stats),
            ]),
        ];

        $tools = [
            Button::navigate(Icon::Printer->label(__('Bonprinter', 'minomarkt')), ScreenRoute::Print),
            Button::navigate(Icon::Form->label(__('Formulieren', 'minomarkt')), ScreenRoute::Forms),
        ];
        if ($request->actor->role?->atLeast(AdminRole::Owner) === true) {
            $tools[] = Button::navigate(Icon::Settings->label(__('Beheer', 'minomarkt')), ScreenRoute::Admin, '', 0, ButtonTone::Primary);
        }
        $rows[] = new ButtonRow($tools);

        return $rows;
    }
}
