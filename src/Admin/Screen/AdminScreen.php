<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\AdminActionKey;
use App\Admin\Actor\AdminRole;
use App\Order\PickupClosureRepository;

final class AdminScreen extends AbstractMenuScreen
{
    public function __construct(private readonly PickupClosureRepository $closures)
    {
    }

    public function route(): ScreenRoute
    {
        return ScreenRoute::Admin;
    }

    public function minRole(): AdminRole
    {
        return AdminRole::Owner;
    }

    public function build(ScreenRequest $request): Screen
    {
        $closures = count($this->closures->upcoming());

        return $this->menu(Icon::Settings, __('Beheer voor de eigenaar', 'minomarkt'), [new ScreenSection(null, [
            ScreenLine::text(sprintf(_n('%d afhaalsluiting gepland', '%d afhaalsluitingen gepland', $closures, 'minomarkt'), $closures), Icon::Calendar),
            new ScreenLine([TextSpan::italic(__('Kies hieronder wat je wilt beheren. Prijzen, vaste openingstijden, afhaalregels en spaarregels pas je aan in wp-admin.', 'minomarkt'))]),
        ])], [
            new ButtonRow([
                Button::navigate(Icon::Customer->label(__('Klanten & punten', 'minomarkt')), ScreenRoute::Customer),
                Button::navigate(Icon::Coupon->label(__('Kortingscodes', 'minomarkt')), ScreenRoute::Coupons),
            ]),
            new ButtonRow([
                Button::navigate(Icon::Calendar->label(__('Sluitingen & tijden', 'minomarkt')), ScreenRoute::Pickup),
                Button::navigate(Icon::Form->label(__('Formulieren', 'minomarkt')), ScreenRoute::Forms),
            ]),
            new ButtonRow([
                Button::navigate(Icon::Printer->label(__('Bonprinter', 'minomarkt')), ScreenRoute::Print),
                Button::navigate(Icon::Settings->label(__('Systeemstatus', 'minomarkt')), ScreenRoute::SystemHealth),
            ]),
            new ButtonRow([
                Button::navigate(Icon::People->label(__('Toegang & rollen', 'minomarkt')), ScreenRoute::Who),
                Button::navigate(Icon::Log->label(__('Beheerlog', 'minomarkt')), ScreenRoute::AuditLog),
                Button::action(Icon::Bot->label(__('Botverbinding vernieuwen', 'minomarkt')), AdminActionKey::WebhookResync),
            ]),
        ], new ButtonRow([self::homeButton(), Button::action(Icon::Cache->label(__('Cache legen', 'minomarkt')), AdminActionKey::CacheClear)]));
    }
}
