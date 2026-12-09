<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Order\Order;
use App\Order\OrderQuery;

final class OpenScreen extends AbstractMenuScreen
{
    public function route(): ScreenRoute
    {
        return ScreenRoute::Open;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        $now = self::now();
        $filter = OpenFilter::tryFrom($request->argument) ?? OpenFilter::All;
        $orders = array_values(array_filter(self::wrap(OrderQuery::activeOpen()), static fn (Order $order): bool => $filter->includes($order, $now)));
        $total = 0.0;

        /** @var array<string, list<Order>> $grouped */
        $grouped = [];
        foreach ($orders as $order) {
            $grouped[OpenGroup::of($order, $now)->name][] = $order;
            $total += $order->total();
        }

        $ordered = [];
        foreach (OpenGroup::cases() as $group) {
            array_push($ordered, ...($grouped[$group->name] ?? []));
        }

        $label = $filter === OpenFilter::Now ? __('Nu afhandelen', 'minomarkt') : __('Openstaande bestellingen', 'minomarkt');
        $title = sprintf('%s · %s · %s', $label, StatsLines::orderCount(count($orders)), PlainText::price($total));

        $slice = PageSlice::of($ordered, $request->page);
        $rows = self::orderRows($slice->items, back: ButtonTarget::navigate($this->route(), $filter->value, $slice->page));
        $rows[] = new ButtonRow(array_values(array_map(
            fn (OpenFilter $tab): Button => Button::navigate($tab->label(), $this->route(), $tab->value, tone: $tab === $filter ? ButtonTone::Primary : ButtonTone::Neutral),
            array_filter(OpenFilter::cases(), static fn (OpenFilter $tab): bool => $tab !== OpenFilter::All),
        )));
        $sections = $slice->items !== []
            ? $this->sections($slice->items, $grouped, $now)
            : [new ScreenSection(null, [self::emptyLine(__('Geen open bestellingen in dit overzicht.', 'minomarkt'), Icon::PickedUp)])];
        if ($filter === OpenFilter::Now) {
            array_unshift($sections, new ScreenSection(null, [ScreenLine::text(__('Afhalen binnen twee uur en bestellingen die vandaag te laat zijn.', 'minomarkt'))]));
        }

        return $this->menu(
            Icon::Open,
            $title,
            $sections,
            $rows,
            new ButtonRow([
                self::homeButton(),
                Button::navigate(OpenFilter::All->label(), $this->route(), OpenFilter::All->value),
                Button::navigate(Icon::Refresh->glyph(), $this->route(), $filter->value, $slice->page),
                Button::navigate(Icon::PickedUp->label(__('Afhalen kiezen', 'minomarkt')), ScreenRoute::PickupSelection),
            ]),
            $slice->pagination($this->route(), $filter->value),
            true,
        );
    }

    /**
     * @param list<Order>                $page
     * @param array<string, list<Order>> $grouped
     * @return list<ScreenSection>
     */
    private function sections(array $page, array $grouped, \DateTimeImmutable $now): array
    {
        $sections = [];
        foreach (OpenGroup::cases() as $group) {
            $members = array_values(array_filter($page, static fn (Order $order): bool => OpenGroup::of($order, $now) === $group));
            if ($members === []) {
                continue;
            }

            $sections[] = new ScreenSection(
                sprintf('%s · %d', $group->label(), count($grouped[$group->name] ?? [])),
                array_map(OrderLines::listLine(...), $members),
            );
        }

        return $sections;
    }
}
