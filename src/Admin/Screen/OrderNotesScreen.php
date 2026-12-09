<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Order\Order;

final class OrderNotesScreen extends AbstractMenuScreen
{
    private const RECENT_NOTES = 5;

    private const NUMBER_PREFIX = '#';

    public function route(): ScreenRoute
    {
        return ScreenRoute::Notes;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        $argument = ltrim(trim($request->argument), self::NUMBER_PREFIX);
        if ($argument === '') {
            return $this->recentOrders($request);
        }

        $context = OrderCardContext::fromArgument($argument);
        $order = Order::find($context->orderId);

        if ($order === null) {
            return $this->invokerOnly(
                sprintf(__('Bestelling #%s niet gevonden', 'minomarkt'), $argument),
                Icon::Notes,
                [new ScreenSection(null, [new ScreenLine([new TextSpan(__('Stuur de opdracht met het bestelnummer, bijvoorbeeld ', 'minomarkt')), TextSpan::code('/notities 1652')])])],
                [],
                $this->homeRow($this->route()),
                null,
                true,
            );
        }

        $sections = [];

        $customer = $order->customerNote();
        if ($customer !== '') {
            $sections[] = new ScreenSection(__('Opmerking van de klant', 'minomarkt'), [ScreenLine::text($customer, Icon::Note)]);
        }

        $recent = $this->recentLines($order);
        if ($recent !== []) {
            $sections[] = new ScreenSection(__('Recente notities', 'minomarkt'), $recent);
        }

        if ($sections === []) {
            $sections[] = new ScreenSection(null, [self::emptyLine(__('Bij deze bestelling staan nog geen notities.', 'minomarkt'))]);
        }

        return $this->invokerOnly(
            sprintf(__('Notities bij bestelling #%s', 'minomarkt'), $order->number()),
            Icon::Notes,
            [new ScreenSection(null, OrderLines::timing($order)), ...$sections],
            [new ButtonRow([Button::action(Icon::Add->label(__('Notitie toevoegen', 'minomarkt')), AdminActionKey::OrderNoteAdd, (string) $order->id())])],
            new ButtonRow([
                self::backButton(ScreenRoute::OrderCard, $context->argument()),
                Button::navigate(__('Notitielijst', 'minomarkt'), $this->route()),
                self::homeButton(),
            ]),
            null,
            true,
        );
    }

    private function recentOrders(ScreenRequest $request): Screen
    {
        $slice = self::recentOrderPage($request->page);
        $sections = [
            OrderLines::recentSection($slice->items),
            new ScreenSection(null, [new ScreenLine([
                new TextSpan(__('Tik op een bestelnummer om de notities te bekijken. Voor een andere bestelling stuur je bijvoorbeeld ', 'minomarkt')),
                TextSpan::code('/notities 1652'),
                new TextSpan('.'),
            ])]),
        ];

        return $this->menu(
            Icon::Notes,
            __('Bestelnotities', 'minomarkt'),
            $sections,
            self::orderRows($slice->items, $this->route()),
            $this->homeRow(),
            $slice->pagination($this->route(), ''),
            true,
        );
    }

    /**
     * @return list<ScreenLine>
     */
    private function recentLines(Order $order): array
    {
        $notes = wc_get_order_notes([
            'order_id' => $order->id(),
            'limit' => self::RECENT_NOTES,
            'orderby' => 'date_created',
            'order' => 'DESC',
        ]);

        $lines = [];
        foreach ($notes as $note) {
            $author = PlainText::fromHtml((string) ($note->added_by ?? ''));
            $when = $note->date_created instanceof \WC_DateTime ? PlainText::dateTime($note->date_created) : '';
            $lines[] = new ScreenLine([TextSpan::italic(implode(' · ', array_filter(
                [$author !== '' ? $author : __('systeem', 'minomarkt'), $when],
                static fn (string $part): bool => $part !== '',
            )))]);

            $body = PlainText::fromHtml((string) ($note->content ?? ''));
            if ($body !== '') {
                $lines[] = ScreenLine::text($body);
            }
        }

        return $lines;
    }
}
