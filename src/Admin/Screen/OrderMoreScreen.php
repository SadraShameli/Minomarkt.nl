<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\Order\OrderCancelInput;
use App\Admin\Actor\AdminRole;
use App\Order\Order;
use App\Order\OrderStatus;
use App\Order\OrderTransition;

final readonly class OrderMoreScreen implements ChatScreen
{
    public function route(): ScreenRoute
    {
        return ScreenRoute::More;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Staff;
    }

    public function touchesPersonalData(): bool
    {
        return true;
    }

    public function build(ScreenRequest $request): Screen
    {
        $context = OrderCardContext::fromArgument($request->argument);
        $order = Order::find($context->orderId);

        if ($order === null) {
            return $this->overlay('', [new ScreenSection(null, [ScreenLine::text(__('Ik kan deze bestelling niet vinden. Sluit dit scherm en open de bestelling opnieuw vanuit het menu.', 'minomarkt'))])], [
                new ButtonRow([Button::navigate(__('‹ Naar het menu', 'minomarkt'), ScreenRoute::Home)]),
            ]);
        }

        $lines = OrderLines::timing($order);
        $name = OrderLines::showsPersonalData($order) ? PlainText::fromHtml($order->customerName()) : '';
        if ($name !== '') {
            $lines[] = ScreenLine::text($name);
        }

        $lines[] = new ScreenLine([TextSpan::italic(__('Dit scherm is alleen voor jou zichtbaar.', 'minomarkt'))]);

        return $this->overlay(sprintf(__('Opties voor bestelling #%s', 'minomarkt'), $order->number()), [new ScreenSection(null, $lines)], $this->rows($order, $request->actor->role?->atLeast(AdminRole::Owner) === true, $context));
    }

    /**
     * @return list<ButtonRow>
     */
    private function rows(Order $order, bool $isOwner, OrderCardContext $context): array
    {
        $contact = [];

        $phone = OrderLines::showsPersonalData($order) ? PlainText::fromHtml($order->billingPhone()) : '';
        if ($phone !== '') {
            $contact[] = Button::copyText(Icon::Copy->label(__('Kopieer telefoonnummer', 'minomarkt')), $phone);
        }

        $editUrl = $order->wc()->get_edit_order_url();
        if ($editUrl !== '') {
            $contact[] = Button::url(Icon::Link->label(__('Open in wp-admin', 'minomarkt')), $editUrl);
        }

        $rows = $contact !== [] ? [new ButtonRow($contact)] : [];

        $changes = [];
        if (OrderTransition::Cancel->isAllowedFrom($order->orderStatus())) {
            $changes[] = Button::action(
                Icon::Cancelled->label(__('Bestelling annuleren…', 'minomarkt')),
                AdminActionKey::OrderCancel,
                (new OrderCancelInput($order->id()))->argument(),
            );
        }
        if ($isOwner && in_array($order->status(), OrderStatus::activeValues(), true)) {
            $changes[] = Button::action(Icon::Time->label(__('Afhaaltijd verzetten…', 'minomarkt')), AdminActionKey::PickupReschedule, (string) $order->id());
        }
        if ($changes !== []) {
            $rows[] = new ButtonRow($changes);
        }

        $rows[] = new ButtonRow([
            Button::navigate(Icon::Printer->label(__('Bon bekijken', 'minomarkt')), ScreenRoute::Print, (string) $order->id()),
            Button::action(__('Bon opnieuw afdrukken', 'minomarkt'), AdminActionKey::PrintRequeue, (string) $order->id()),
        ]);

        $rows[] = new ButtonRow([
            Button::navigate(Icon::Notes->label(__('Notities bekijken', 'minomarkt')), ScreenRoute::Notes, $context->argument()),
            Button::navigate(Icon::Customer->label(__('Klant & historie', 'minomarkt')), ScreenRoute::Customer, CustomerLookupScreen::forOrderArgument($order)),
        ]);
        $rows[] = new ButtonRow([Button::navigate(__('‹ Terug naar bestelling', 'minomarkt'), ScreenRoute::OrderCard, $context->argument())]);

        return $rows;
    }

    /**
     * @param list<ScreenSection> $sections
     * @param list<ButtonRow>     $rows
     */
    private function overlay(string $title, array $sections, array $rows): Screen
    {
        return new Screen(
            route: ScreenRoute::More,
            title: $title,
            sections: $sections,
            rows: $rows,
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::More,
        );
    }

}
