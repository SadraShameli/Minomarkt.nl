<?php

declare(strict_types=1);

namespace App\ThirdParty\Newsletter;

use App\Pages\Drawing;
use App\Pages\NoticeFace;

enum NewsletterConfirmationState: string
{
    case Done = 'done';
    case Failed = 'failed';
    case Unavailable = 'unavailable';

    public function face(): NoticeFace
    {
        return match ($this) {
            self::Done => new NoticeFace(
                __('Je bent aangemeld', 'minomarkt'),
                __('Leuk dat je erbij bent! Vanaf nu krijg je onze nieuwsbrief. Afmelden kan altijd, onderaan elke e-mail.', 'minomarkt'),
                Drawing::Envelope,
            ),
            self::Failed => new NoticeFace(
                __('Aanmelden niet gelukt', 'minomarkt'),
                __('Deze link is verlopen of al gebruikt. Meld je onderaan deze pagina opnieuw aan.', 'minomarkt'),
                Drawing::Envelope,
            ),
            self::Unavailable => new NoticeFace(
                __('Even geduld', 'minomarkt'),
                __('We konden je aanmelding nu niet afronden. Klik over een paar minuten opnieuw op de link in de e-mail.', 'minomarkt'),
                Drawing::Envelope,
            ),
        };
    }
}
