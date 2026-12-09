<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Actor\AdminRole;
use App\Order\Order;
use App\Order\OrderSearch;
use App\Product\Availability\AvailabilityCatalog;
use App\Product\Availability\AvailabilityTarget;

final class SearchScreen extends AbstractMenuScreen
{
    private const MAX_CUSTOMERS = 3;

    private const MAX_PRODUCTS = 3;

    private const MAX_TITLE_TERM = 30;

    public function __construct(private readonly AvailabilityCatalog $availability)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Search;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        $term = trim((string) preg_replace('/\s+/u', ' ', $request->argument));

        if ($term === '') {
            return $this->recent($request);
        }

        $orders = OrderSearch::find($term);
        $products = $this->availability->search($term);
        $slice = PageSlice::of($orders, $request->page);
        $isOwner = $request->actor->role?->atLeast(AdminRole::Owner) === true;
        $title = sprintf('“%s” · %s', PlainText::truncate($term, self::MAX_TITLE_TERM), sprintf(_n('%d resultaat', '%d resultaten', count($orders) + count($products), 'minomarkt'), count($orders) + count($products)));

        if ($orders === [] && $products === []) {
            return $this->menu(Icon::Search, $title, [new ScreenSection(null, [
                self::emptyLine(__('Geen resultaten voor deze zoekterm.', 'minomarkt'), Icon::Search),
                ScreenLine::text(__('Probeer een deel van de naam of zoek met het bestelnummer of telefoonnummer.', 'minomarkt')),
            ])], [], $this->homeRow($this->route()), null, true);
        }

        $sections = [];
        if ($slice->items !== []) {
            $sections[] = new ScreenSection(
                __('Bestellingen', 'minomarkt'),
                array_map(OrderLines::listLine(...), $slice->items),
            );
        }

        if ($isOwner && $slice->page === 0) {
            $customers = $this->customerSection($orders);
            if ($customers !== null) {
                $sections[] = $customers;
            }
        }

        if ($products !== [] && $slice->page === 0) {
            $sections[] = new ScreenSection(__('Producten', 'minomarkt'), array_map(
                static fn (AvailabilityTarget $target): ScreenLine => ScreenLine::text(
                    sprintf('%s · %s', $target->label, $target->context),
                    $target->available ? Icon::On : Icon::Off,
                ),
                array_slice($products, 0, self::MAX_PRODUCTS),
            ));
        }

        $rows = self::orderRows($slice->items, back: ButtonTarget::navigate($this->route(), $term, $slice->page));
        if ($products !== []) {
            $rows[] = new ButtonRow([Button::navigate(
                Icon::On->label(sprintf(__('Voorraad: “%s”', 'minomarkt'), PlainText::truncate($term, self::MAX_TITLE_TERM))),
                ScreenRoute::Stock,
                StockView::search($term)->argument(),
            )]);
        }
        return $this->menu(
            Icon::Search,
            $title,
            $sections,
            $rows,
            new ButtonRow([Button::navigate(Icon::Search->label(__('Recente bestellingen', 'minomarkt')), $this->route()), self::homeButton()]),
            $slice->pagination(ScreenRoute::Search, $term),
            true,
        );
    }

    private function recent(ScreenRequest $request): Screen
    {
        $slice = self::recentOrderPage($request->page);
        $sections = [
            OrderLines::recentSection($slice->items),
            new ScreenSection(null, [
                new ScreenLine([
                    new TextSpan(__('Zoek op nummer, klantnaam, telefoonnummer of productnaam. Stuur bijvoorbeeld ', 'minomarkt')),
                    TextSpan::code('/zoek jan'),
                    new TextSpan('.'),
                ]),
            ]),
        ];
        $browse = new ButtonRow([
            Button::navigate(Icon::On->label(__('Producten & opties', 'minomarkt')), ScreenRoute::Stock, StockView::catalog()->argument()),
            Button::navigate(Icon::Customer->label(__('Klanten', 'minomarkt')), ScreenRoute::Customer),
        ]);

        return $this->menu(
            Icon::Search,
            __('Bestellingen en producten zoeken', 'minomarkt'),
            $sections,
            [...self::orderRows($slice->items, back: ButtonTarget::navigate($this->route(), '', $slice->page)), $browse],
            $this->homeRow(),
            $slice->pagination($this->route(), ''),
            true,
        );
    }

    /**
     * @param list<Order> $orders
     */
    private function customerSection(array $orders): ?ScreenSection
    {
        $names = [];
        $counts = [];
        foreach ($orders as $order) {
            $email = strtolower(trim((string) $order->wc()->get_billing_email()));
            $name = PlainText::fromHtml($order->customerName());
            $key = $email !== '' ? $email : $name;
            if ($key === '') {
                continue;
            }

            $names[$key] ??= $name !== '' ? $name : $email;
            $counts[$key] = ($counts[$key] ?? 0) + 1;
        }

        if ($names === []) {
            return null;
        }

        $lines = [];
        foreach (array_slice($names, 0, self::MAX_CUSTOMERS, true) as $key => $name) {
            $lines[] = ScreenLine::text(sprintf('%s · %s', $name, StatsLines::orderCount($counts[$key] ?? 0)), Icon::Customer);
        }

        return new ScreenSection(__('Klanten (eigenaar)', 'minomarkt'), $lines);
    }
}
