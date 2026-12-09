<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\ConfirmationClaim;
use App\Order\Order;
use App\Order\OrderStatus;

final readonly class PickupAllConfirmScreen
{
    /**
     * @param list<Order> $orders
     */
    public function build(array $orders, ConfirmationClaim $claim, string $token): Screen
    {
        $count = count($orders);

        if ($count === 0) {
            return new Screen(
                route: ScreenRoute::Confirm,
                title: '',
                sections: [new ScreenSection(null, [ScreenLine::text(__('Geen bestellingen klaar voor afhalen vandaag.', 'minomarkt'))])],
                rows: [new ButtonRow([Button::navigate(__('Opnieuw selecteren', 'minomarkt'), ScreenRoute::PickupSelection)])],
                visibility: Visibility::InvokerOnly,
                delivery: new DeliveryOptions(Notify::Silent, true),
            );
        }

        $lines = [new ScreenLine([
            new TextSpan(__('Dit geldt voor de geselecteerde bestellingen met de status ‘', 'minomarkt')),
            TextSpan::italic(wc_get_order_status_name(OrderStatus::READY_PICKUP->value)),
            new TextSpan(__('’ die vandaag worden afgehaald.', 'minomarkt')),
        ])];

        foreach (array_slice($orders, 0, ScreenEnvelope::MAX_ITEMS_PER_PAGE) as $order) {
            $lines[] = OrderLines::listLine($order);
        }

        $hidden = $count - ScreenEnvelope::MAX_ITEMS_PER_PAGE;
        if ($hidden > 0) {
            $lines[] = new ScreenLine([TextSpan::italic(sprintf(__('… en nog %d', 'minomarkt'), $hidden))]);
        }

        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(_n('%d bestelling als opgehaald markeren?', '%d bestellingen als opgehaald markeren?', $count, 'minomarkt'), $count),
            sections: [
                new ScreenSection(null, $lines),
                new ScreenSection(null, [new ScreenLine([TextSpan::italic(sprintf(
                    __('Staat er een bestelling tussen die nog niet is opgehaald? Annuleer dan en gebruik %1$s Niet opgehaald op de bestelkaart als de afhaaltijd voorbij is. Deze bevestiging verloopt om %2$s.', 'minomarkt'),
                    Icon::NoShow->glyph(),
                    wp_date('H:i', $claim->expiresAt->getTimestamp()),
                ))])]),
            ],
            rows: [new ButtonRow([
                Button::cancel(__('‹ Annuleren', 'minomarkt'), $token),
                Button::confirm(Icon::PickedUp->label(sprintf(__('Markeer %d als opgehaald', 'minomarkt'), $count)), $token),
            ])],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::PickedUp,
        );
    }
}
