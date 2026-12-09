<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\DateArgument;
use App\Admin\Action\Pickup\PickupRescheduleInput;
use App\Admin\Actor\AdminRole;
use App\Order\Order;
use App\Order\OrderStatus;
use App\Order\PickupClosure;
use App\ThirdParty\Pickup\BookablePickupSlot;
use App\ThirdParty\Pickup\SlotAvailability;
use App\ThirdParty\Pickup\SlotEngine;

final class PickupRescheduleSlotsScreen extends AbstractMenuScreen
{
    private const PER_ROW = 3;

    public function __construct(private readonly SlotEngine $slots)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::PickupRescheduleSlots;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public static function argument(int $orderId, ?\DateTimeImmutable $day = null): string
    {
        return $day === null ? (string) $orderId : $orderId . '.' . $day->format(PickupClosure::DATE_FORMAT);
    }

    public function build(ScreenRequest $request): Screen
    {
        [$id, $date] = array_pad(explode('.', $request->argument, 2), 2, '');
        $order = ctype_digit($id) ? Order::find((int) $id) : null;
        if ($order === null || !in_array($order->status(), OrderStatus::activeValues(), true)) {
            return $this->menu(Icon::Time, __('Afhaaltijd verzetten', 'minomarkt'), [
                new ScreenSection(null, [ScreenLine::text(__('Deze bestelling kan niet worden verzet.', 'minomarkt'), Icon::Warning)]),
            ], [], $this->homeRow(), protectContent: true);
        }

        $today = self::today();
        $parsed = $date !== '' ? DateArgument::date($date, $today) : null;
        $day = $parsed !== null && $parsed >= $today ? $parsed : $today;
        $current = $order->slotStart();
        $choices = array_values(array_filter(
            $this->slots->bookableSlotsFor($day, $order->id()),
            static fn (BookablePickupSlot $slot): bool => $slot->availability() === SlotAvailability::Offered && $slot->start != $current,
        ));
        $page = PageSlice::of($choices, $request->page, self::PER_ROW * 2);
        $argument = self::argument($order->id(), $day);
        $rows = [new ButtonRow($this->days($order->id(), $day, $today))];
        foreach (array_chunk($page->items, self::PER_ROW) as $chunk) {
            $rows[] = new ButtonRow(array_map(static fn (BookablePickupSlot $slot): Button => Button::action(
                sprintf(__('%1$s · %2$d vrij', 'minomarkt'), $slot->start->format('H:i'), $slot->remaining),
                AdminActionKey::PickupReschedule,
                (new PickupRescheduleInput($order->id(), $slot->start))->argument(),
            ), $chunk));
        }

        return $this->menu(
            Icon::Time,
            sprintf(__('Afhaaltijd verzetten · #%s', 'minomarkt'), $order->number()),
            [new ScreenSection(PlainText::date($day), [ScreenLine::text($choices !== []
                ? __('Kies een nieuw afhaalmoment.', 'minomarkt')
                : __('Geen vrije afhaalmomenten op deze dag.', 'minomarkt'))])],
            $rows,
            new ButtonRow([
                self::backButton(ScreenRoute::More, (string) $order->id()),
                Button::navigate(Icon::Refresh->label(__('Vernieuwen', 'minomarkt')), $this->route(), $argument, $page->page),
            ]),
            $page->pagination($this->route(), $argument),
            protectContent: true,
        );
    }

    /** @return list<Button> */
    private function days(int $orderId, \DateTimeImmutable $day, \DateTimeImmutable $today): array
    {
        $buttons = [];
        if ($day > $today) {
            $buttons[] = Button::navigate(__('‹ Vorige dag', 'minomarkt'), $this->route(), self::argument($orderId, $day->modify('-1 day')));
        }
        $buttons[] = Button::navigate(__('Volgende dag ›', 'minomarkt'), $this->route(), self::argument($orderId, $day->modify('+1 day')));

        return $buttons;
    }
}
