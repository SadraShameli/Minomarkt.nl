<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\ConfirmationClaim;
use App\Admin\Action\Pickup\PickupReopenInput;

final readonly class PickupReopenConfirmScreen
{
    public function build(PickupReopenInput $input, bool $available, ConfirmationClaim $claim, string $token): Screen
    {
        $buttons = [Button::cancel(__('Annuleren', 'minomarkt'), $token)];
        $lines = [ScreenLine::text(__('Deze sluiting kan niet meer worden opgeheven.', 'minomarkt'), Icon::Warning)];
        if ($available) {
            $buttons[] = Button::confirm(__('Ja, hef de sluiting op', 'minomarkt'), $token);
            $lines = [
                ScreenLine::text(__('Na het opheffen gelden de afhaaluren en uitzonderingen uit wp-admin.', 'minomarkt')),
                ScreenLine::text(sprintf(__('Deze bevestiging verloopt om %s.', 'minomarkt'), wp_date('H:i', $claim->expiresAt->getTimestamp()))),
            ];
        }

        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('Botsluiting op %s opheffen?', 'minomarkt'), PlainText::date($input->date)),
            sections: [new ScreenSection(null, $lines)],
            rows: [new ButtonRow($buttons)],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::Calendar,
        );
    }
}
