<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\ConfirmationClaim;
use App\Admin\Action\Pickup\PickupCloseInput;
use App\Order\Order;

final readonly class PickupCloseConfirmScreen
{
    /**
     * @param list<Order> $booked
     */
    public function build(PickupCloseInput $input, array $booked, bool $alreadyClosed, ConfirmationClaim $claim, string $token): Screen
    {
        $day = (string) wp_date('D j M Y', $input->date->getTimestamp());

        if ($alreadyClosed) {
            return new Screen(
                route: ScreenRoute::Confirm,
                title: '',
                sections: [new ScreenSection(null, [ScreenLine::text(sprintf(__('%s is al gesloten voor afhalen.', 'minomarkt'), $day), Icon::Calendar)])],
                rows: [new ButtonRow([
                    Button::cancel(__('Sluiten', 'minomarkt'), $token),
                    Button::navigate(__('Betrokken bestellingen', 'minomarkt'), ScreenRoute::PickupAffectedOrders, $input->dateKey()),
                ])],
                visibility: Visibility::InvokerOnly,
                delivery: new DeliveryOptions(Notify::Silent, true),
            );
        }

        $sections = [];
        if ($input->reason !== '') {
            $sections[] = new ScreenSection(null, [new ScreenLine([new TextSpan(__('Reden: ', 'minomarkt')), TextSpan::italic($input->reason)])]);
        }

        $orderLines = array_map(static fn (Order $order): ScreenLine => OrderLines::listLine($order), array_slice($booked, 0, ScreenEnvelope::MAX_ITEMS_PER_PAGE));
        $hidden = count($booked) - ScreenEnvelope::MAX_ITEMS_PER_PAGE;
        if ($hidden > 0) {
            $orderLines[] = new ScreenLine([TextSpan::italic(sprintf(__('… en nog %d', 'minomarkt'), $hidden))]);
        }

        $sections[] = $booked === []
            ? new ScreenSection(null, [ScreenLine::text(__('Nog geen bestellingen voor deze dag.', 'minomarkt'), Icon::Empty)])
            : new ScreenSection(sprintf(__('Al geplande bestellingen (%d)', 'minomarkt'), count($booked)), $orderLines);

        $sections[] = new ScreenSection(__('Na je bevestiging', 'minomarkt'), [
            ScreenLine::text(__('Klanten kunnen deze dag niet meer kiezen voor nieuwe bestellingen.', 'minomarkt')),
            ScreenLine::text(__('Bestaande bestellingen blijven ingepland. Klanten krijgen geen automatisch bericht. Neem zelf contact op als je een bestelling moet verzetten.', 'minomarkt')),
        ]);

        $sections[] = new ScreenSection(null, [new ScreenLine([TextSpan::italic(sprintf(
            __('Deze bevestiging verloopt om %s.', 'minomarkt'),
            wp_date('H:i', $claim->expiresAt->getTimestamp()),
        ))])]);

        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('Afhalen sluiten op %s?', 'minomarkt'), $day),
            sections: $sections,
            rows: [
                new ButtonRow([Button::cancel(__('‹ Nee, terug', 'minomarkt'), $token)]),
                new ButtonRow([Button::confirm(Icon::Calendar->label(sprintf(__('Ja, sluit %s', 'minomarkt'), $day)), $token, ButtonTone::Neutral)]),
            ],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::Calendar,
        );
    }
}
