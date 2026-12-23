<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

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

    public function confirmation(): string
    {
        return match ($this) {
            self::Accepted => __('Bedankt! Je bent aangemeld voor de nieuwsbrief.', 'minomarkt'),
            self::Pending, self::Processing => __('Je aanmelding is ontvangen. We verwerken je inschrijving; dit kan even duren.', 'minomarkt'),
            self::Failed => __('Aanmelden is niet gelukt. Probeer het later opnieuw.', 'minomarkt'),
            self::Cancelled => __('Je aanmelding is niet verwerkt. Neem contact met ons op als je je wilt aanmelden.', 'minomarkt'),
        };
    }
}
