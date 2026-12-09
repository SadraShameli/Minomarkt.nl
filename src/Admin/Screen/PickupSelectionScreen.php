<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\Order\PickupAllInput;
use App\Order\Order;
use App\Order\OrderQuery;

final class PickupSelectionScreen extends AbstractMenuScreen
{
    public function route(): ScreenRoute
    {
        return ScreenRoute::PickupSelection;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        try {
            $selection = PickupAllInput::fromArgument($request->argument);
        } catch (InvalidAdminActionInput) {
            return $this->menu(Icon::PickedUp, __('Selectie is ongeldig', 'minomarkt'), [], [], $this->homeRow($this->route()), null, true);
        }
        $orders = self::wrap(OrderQuery::readyForCollectionToday(self::today()));
        $selected = array_intersect_key(array_flip($selection->orderIds), array_flip(array_map(static fn (Order $order): int => $order->id(), $orders)));
        $slice = PageSlice::of($orders, $request->page);
        $buttons = [];
        foreach ($slice->items as $order) {
            $next = $selected;
            $isSelected = isset($next[$order->id()]);
            if ($isSelected) {
                unset($next[$order->id()]);
            } else {
                $next[$order->id()] = 0;
            }
            $buttons[] = Button::navigate(
                ($isSelected ? '✓ ' : '') . '#' . $order->number(),
                $this->route(),
                (new PickupAllInput(array_keys($next)))->argument(),
                $slice->page,
                $isSelected ? ButtonTone::Primary : ButtonTone::Neutral,
            );
        }
        $navigation = [self::backButton(ScreenRoute::Open)];
        if ($selected !== []) {
            $navigation[] = Button::action(
                sprintf(__('Controleer selectie (%d)', 'minomarkt'), count($selected)),
                AdminActionKey::PickupAllConfirm,
                (new PickupAllInput(array_keys($selected)))->argument(),
                ButtonTone::Positive,
            );
        }

        return $this->menu(
            Icon::PickedUp,
            __('Afgehaalde bestellingen selecteren', 'minomarkt'),
            [
                new ScreenSection(null, [ScreenLine::text(__('Selecteer alleen bestellingen die je daadwerkelijk hebt meegegeven.', 'minomarkt'))]),
                new ScreenSection(null, $orders !== [] ? array_map(OrderLines::listLine(...), $slice->items) : [
                    self::emptyLine(__('Geen bestellingen klaar om af te halen.', 'minomarkt')),
                ]),
            ],
            array_map(static fn (array $row): ButtonRow => new ButtonRow($row), array_chunk($buttons, 4)),
            new ButtonRow($navigation),
            $slice->pagination($this->route(), (new PickupAllInput(array_keys($selected)))->argument()),
            true,
        );
    }
}
