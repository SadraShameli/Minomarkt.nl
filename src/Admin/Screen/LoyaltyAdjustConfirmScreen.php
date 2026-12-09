<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\ConfirmationClaim;
use App\Admin\Action\Loyalty\LoyaltyAdjustInput;
use App\Customer\CustomerProfile;
use App\ThirdParty\Loyalty\LedgerEntryType;

final readonly class LoyaltyAdjustConfirmScreen
{
    public function build(LoyaltyAdjustInput $input, ?CustomerProfile $profile, ConfirmationClaim $claim, string $token): Screen
    {
        if ($profile === null) {
            return $this->refusal(sprintf(__('Ik kan klant #%d niet vinden. Zoek de klant opnieuw op met /klant.', 'minomarkt'), $input->userId), $token);
        }

        $after = $profile->balance + $input->delta;
        if ($after < 0) {
            return $this->refusal(sprintf(
                __('%1$s heeft %2$d punten. Met een wijziging van %3$s zou het saldo onder nul komen.', 'minomarkt'),
                $profile->name,
                $profile->balance,
                $input->signedDelta(),
            ), $token);
        }

        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('Wil je het puntensaldo met %s wijzigen?', 'minomarkt'), $input->signedDelta()),
            sections: [
                new ScreenSection(null, [
                    ScreenLine::text(sprintf(__('%1$s · klant #%2$d', 'minomarkt'), $profile->name, $profile->userId), Icon::Customer),
                    new ScreenLine([
                        new TextSpan(sprintf(__('Huidig saldo %d. Nieuw saldo: ', 'minomarkt'), $profile->balance)),
                        TextSpan::bold(sprintf(_n('%d punt', '%d punten', $after, 'minomarkt'), $after)),
                    ], Icon::Points),
                    new ScreenLine([new TextSpan(__('Reden: ', 'minomarkt')), TextSpan::italic($input->reason)], Icon::Note),
                ]),
                new ScreenSection(null, [new ScreenLine([TextSpan::italic(sprintf(
                    __('De klant ziet de wijziging als ‘%1$s’ in Mijn account. Deze bevestiging verloopt om %2$s.', 'minomarkt'),
                    LedgerEntryType::ManualAdjustment->label(),
                    wp_date('H:i', $claim->expiresAt->getTimestamp()),
                ))])]),
            ],
            rows: [
                new ButtonRow([Button::cancel(__('‹ Nee, terug', 'minomarkt'), $token)]),
                new ButtonRow([Button::confirm(Icon::Points->label(sprintf(__('Ja, boek %s punten', 'minomarkt'), $input->signedDelta())), $token, ButtonTone::Neutral)]),
            ],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::Points,
        );
    }

    private function refusal(string $text, string $token): Screen
    {
        return new Screen(
            route: ScreenRoute::Confirm,
            title: '',
            sections: [new ScreenSection(null, [ScreenLine::text($text, Icon::Warning)])],
            rows: [new ButtonRow([Button::cancel(__('Sluiten', 'minomarkt'), $token)])],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
        );
    }
}
