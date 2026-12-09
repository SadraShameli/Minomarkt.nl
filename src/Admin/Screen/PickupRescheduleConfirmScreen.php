<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Action\ConfirmationClaim;
use App\Admin\Action\Pickup\PickupRescheduleAssessment;
use App\Admin\Action\Pickup\PickupRescheduleInput;

final readonly class PickupRescheduleConfirmScreen
{
    public function build(PickupRescheduleInput $input, PickupRescheduleAssessment $assessment, ConfirmationClaim $claim, string $token): Screen
    {
        $order = $assessment->order;
        $end = $assessment->end;
        if ($assessment->isRefused() || $order === null || $end === null) {
            return new Screen(
                route: ScreenRoute::Confirm,
                title: '',
                sections: [new ScreenSection(null, [ScreenLine::text($assessment->refusal, Icon::Warning)])],
                rows: [new ButtonRow([
                    Button::cancel(__('Sluiten', 'minomarkt'), $token),
                    Button::navigate(__('Kies een andere tijd', 'minomarkt'), ScreenRoute::PickupRescheduleSlots, PickupRescheduleSlotsScreen::argument($input->orderId, $input->start)),
                ])],
                visibility: Visibility::InvokerOnly,
                delivery: new DeliveryOptions(Notify::Silent, true),
            );
        }

        $current = OrderLines::slot($order);
        $target = PlainText::dateTimeRange($input->start, $end);
        $needsOverride = $assessment->isFull() && !$input->force;

        $capacity = match (true) {
            $assessment->isFull() && $input->force => new ScreenLine([TextSpan::bold(sprintf(
                __('Alle %d plaatsen zijn bezet. Als je bevestigt, komt deze bestelling er toch bij.', 'minomarkt'),
                $assessment->capacity,
            ))], Icon::Warning),
            $assessment->isFull() => new ScreenLine([TextSpan::bold(sprintf(
                __('Alle %d plaatsen zijn bezet. Ga terug of kies ‘Toch inplannen’.', 'minomarkt'),
                $assessment->capacity,
            ))], Icon::Warning),
            $input->force => ScreenLine::text(__('Ook als dit moment intussen vol raakt, plan je de bestelling toch in.', 'minomarkt'), Icon::Warning),
            default => ScreenLine::text(sprintf(__('Er zijn %1$d van de %2$d plaatsen vrij op dit tijdstip.', 'minomarkt'), $assessment->remaining, $assessment->capacity)),
        };

        $rows = [new ButtonRow([
            Button::cancel(__('Annuleren', 'minomarkt'), $token),
            Button::navigate(__('Kies een andere tijd', 'minomarkt'), ScreenRoute::PickupRescheduleSlots, PickupRescheduleSlotsScreen::argument($input->orderId, $input->start)),
        ])];
        $rows[] = $needsOverride
            ? new ButtonRow([Button::action(Icon::Warning->label(__('Toch inplannen…', 'minomarkt')), AdminActionKey::PickupReschedule, $input->forced()->argument())])
            : new ButtonRow([Button::confirm(Icon::Time->label(sprintf(__('Ja, verzet naar %s', 'minomarkt'), wp_date('H:i', $input->start->getTimestamp()))), $token, ButtonTone::Neutral)]);

        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('Afhaaltijd van bestelling #%s verzetten?', 'minomarkt'), $order->number()),
            sections: [
                new ScreenSection(null, [
                    ScreenLine::text(sprintf(__('Huidige afhaaltijd: %s', 'minomarkt'), $current !== '' ? $current : __('geen afhaalmoment', 'minomarkt')), Icon::Time),
                    new ScreenLine([new TextSpan(__('Nieuwe afhaaltijd: ', 'minomarkt')), TextSpan::bold($target)], Icon::Calendar),
                    $capacity,
                ]),
                new ScreenSection(null, [
                    ScreenLine::text(__('De klant krijgt geen automatisch bericht. Geef de nieuwe afhaaltijd zelf door.', 'minomarkt')),
                    new ScreenLine([TextSpan::italic(sprintf(__('Deze bevestiging verloopt om %s.', 'minomarkt'), wp_date('H:i', $claim->expiresAt->getTimestamp())))]),
                ]),
            ],
            rows: $rows,
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::Time,
        );
    }
}
