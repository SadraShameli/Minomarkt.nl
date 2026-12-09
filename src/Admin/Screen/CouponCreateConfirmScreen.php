<?php

declare(strict_types=1);

namespace App\Admin\Screen;

use App\Admin\Action\ConfirmationClaim;
use App\Admin\Action\Coupon\CouponCreateInput;
use App\ThirdParty\Woo\CouponType;

final readonly class CouponCreateConfirmScreen
{
    public function build(CouponCreateInput $input, bool $codeTaken, ConfirmationClaim $claim, string $token): Screen
    {
        if ($codeTaken) {
            return new Screen(
                route: ScreenRoute::Confirm,
                title: '',
                sections: [new ScreenSection(null, [new ScreenLine([
                    new TextSpan(__('Kortingscode ', 'minomarkt')),
                    TextSpan::bold($input->code),
                    new TextSpan(__(' bestaat al. Ga terug naar Kortingscodes en maak een code met een andere naam aan.', 'minomarkt')),
                ], Icon::Warning)])],
                rows: [new ButtonRow([Button::cancel(__('Sluiten', 'minomarkt'), $token)])],
                visibility: Visibility::InvokerOnly,
                delivery: new DeliveryOptions(Notify::Silent, true),
            );
        }

        $discount = CouponLines::discount($input->type, $input->amount);

        return new Screen(
            route: ScreenRoute::Confirm,
            title: sprintf(__('Kortingscode %s aanmaken?', 'minomarkt'), $input->code),
            sections: [
                new ScreenSection(null, [
                    new ScreenLine([
                        new TextSpan(__('Korting: ', 'minomarkt')),
                        TextSpan::bold($discount),
                        new TextSpan(' (' . $input->type->label() . ($input->type === CouponType::Fixed ? __(' op de hele bestelling', 'minomarkt') : '') . ')'),
                    ], Icon::Money),
                    ScreenLine::text(ucfirst(CouponLines::usage($input->usageLimit))),
                    ScreenLine::text(ucfirst(CouponLines::validity($input->validUntil)), Icon::Calendar),
                    ScreenLine::text(ucfirst(sprintf(__('minimale besteding: %s', 'minomarkt'), $input->minimumSpend !== null ? PlainText::price($input->minimumSpend) : __('geen', 'minomarkt')))),
                ]),
                new ScreenSection(null, [new ScreenLine([TextSpan::italic(sprintf(
                    __('Klanten kunnen de code na bevestiging direct gebruiken. Deze bevestiging verloopt om %s.', 'minomarkt'),
                    wp_date('H:i', $claim->expiresAt->getTimestamp()),
                ))])]),
            ],
            rows: [
                new ButtonRow([Button::cancel(__('‹ Nee, terug', 'minomarkt'), $token)]),
                new ButtonRow([Button::confirm(Icon::Coupon->label(sprintf(__('Ja, maak %s aan', 'minomarkt'), $input->code)), $token, ButtonTone::Neutral)]),
            ],
            visibility: Visibility::InvokerOnly,
            delivery: new DeliveryOptions(Notify::Silent, true),
            icon: Icon::Coupon,
        );
    }
}
