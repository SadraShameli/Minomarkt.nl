<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Forms\FormConfirmation;
use App\Forms\FormKind;
use App\Forms\FormOutcome;

enum SignupStatus: string
{
    case Pending = 'pending';
    case Processing = 'processing';
    case Confirming = 'confirming';
    case Accepted = 'accepted';
    case Failed = 'failed';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Accepted => __('Aangemeld', 'minomarkt'),
            self::Confirming => __('Wacht op klik in de e-mail', 'minomarkt'),
            self::Pending, self::Processing => __('Wordt verwerkt', 'minomarkt'),
            self::Failed => __('Aanmelden mislukt', 'minomarkt'),
            self::Cancelled => __('Geannuleerd', 'minomarkt'),
        };
    }

    public function outcome(): FormOutcome
    {
        return match ($this) {
            self::Accepted, self::Confirming => FormOutcome::sent(FormKind::Newsletter->definition()->confirmation()),
            self::Pending, self::Processing => FormOutcome::sent(new FormConfirmation(
                __('Je aanmelding is ontvangen. De e-mail met de link om hem te bevestigen komt later. Op een drukke dag is dat morgen.', 'minomarkt'),
                isPending: true,
            )),
            self::Failed => FormOutcome::rejected(__('Aanmelden is niet gelukt. Probeer het later opnieuw.', 'minomarkt')),
            self::Cancelled => FormOutcome::rejected(__('Je aanmelding is niet verwerkt. Neem contact met ons op als je je wilt aanmelden.', 'minomarkt')),
        };
    }
}
