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
    case Accepted = 'accepted';
    case Failed = 'failed';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Accepted => __('Aangemeld', 'minomarkt'),
            self::Pending, self::Processing => __('Wordt verwerkt', 'minomarkt'),
            self::Failed => __('Aanmelden mislukt', 'minomarkt'),
            self::Cancelled => __('Geannuleerd', 'minomarkt'),
        };
    }

    public function outcome(): FormOutcome
    {
        return match ($this) {
            self::Accepted => FormOutcome::sent(FormKind::Newsletter->definition()->confirmation()),
            self::Pending, self::Processing => FormOutcome::sent(new FormConfirmation(__('Gelukt! Je aanmelding is binnen.', 'minomarkt'))),
            self::Failed => FormOutcome::rejected(__('Aanmelden is niet gelukt. Probeer het later opnieuw.', 'minomarkt')),
            self::Cancelled => FormOutcome::rejected(__('Je aanmelding is niet verwerkt. Neem contact met ons op als je je wilt aanmelden.', 'minomarkt')),
        };
    }
}
