<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\DateArgument;
use App\Admin\Action\Pickup\PickupReopenInput;
use App\Admin\Actor\AdminRole;
use App\Order\Order;
use App\Order\PickupClosureRepository;

final class PickupAffectedOrdersScreen extends AbstractMenuScreen
{
    private const PER_PAGE = 3;

    public function __construct(private readonly PickupClosureRepository $closures)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::PickupAffectedOrders;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        $day = DateArgument::date($request->argument);
        $closure = $day !== null ? $this->closures->find($day) : null;
        if ($closure === null) {
            return $this->menu(Icon::Calendar, __('Betrokken bestellingen', 'minomarkt'), [
                new ScreenSection(null, [ScreenLine::text(__('Er is geen actieve sluiting voor deze afhaaldag.', 'minomarkt'))]),
            ], [], $this->homeRow(ScreenRoute::Pickup))->confidential(newMessage: true);
        }

        $key = $closure->dateKey();
        $isOwner = $request->actor->role?->atLeast(AdminRole::Owner) === true;
        $page = PageSlice::of(self::wrap($this->closures->bookedOrdersFor($closure->date)), $request->page, self::PER_PAGE);
        $lines = $page->items === []
            ? [ScreenLine::text(__('Er staan geen actieve bestellingen meer op deze dag.', 'minomarkt'), Icon::Empty)]
            : [
                ScreenLine::text(__('Geef een gewijzigde afhaaltijd zelf door aan de klant.', 'minomarkt')),
                ...array_map(static fn (Order $order): ScreenLine => ScreenLine::text(
                    sprintf('#%s · %s · %s', $order->number(), OrderLines::slot($order), $order->statusLabel()),
                    Icon::forStatus($order->orderStatus()),
                ), $page->items),
            ];
        $navigation = [
            self::backButton(ScreenRoute::Pickup, $key),
            Button::navigate(Icon::Refresh->label(__('Vernieuwen', 'minomarkt')), $this->route(), $key, $page->page),
        ];
        $reopenable = $isOwner && $closure->date >= self::today() ? $this->closures->botClosureFor($closure->date) : null;
        if ($reopenable !== null) {
            $navigation[] = Button::action(
                __('Heropenen…', 'minomarkt'),
                AdminActionKey::PickupReopen,
                (new PickupReopenInput($reopenable->date, $reopenable->postId))->argument(),
            );
        }

        return $this->menu(
            Icon::Calendar,
            sprintf(__('Afhalen gesloten op %s', 'minomarkt'), PlainText::date($closure->date)),
            [new ScreenSection(sprintf(__('Betrokken bestellingen (%d)', 'minomarkt'), $page->total), $lines)],
            array_map(fn (Order $order): ButtonRow => $this->orderActions($order, $isOwner), $page->items),
            new ButtonRow($navigation),
            $page->pagination($this->route(), $key),
        )->confidential(newMessage: true);
    }

    private function orderActions(Order $order, bool $isOwner): ButtonRow
    {
        $id = (string) $order->id();
        $rows = [
            Button::navigate('#' . $order->number(), ScreenRoute::OrderCard, $id),
            Button::navigate(__('Contact', 'minomarkt'), ScreenRoute::More, $id),
        ];
        if ($isOwner) {
            $rows[] = Button::navigate(__('Verzetten', 'minomarkt'), ScreenRoute::PickupRescheduleSlots, $id);
        }

        return new ButtonRow($rows);
    }
}
