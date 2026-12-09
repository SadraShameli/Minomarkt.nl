<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

enum InteractionNotice
{
    case NotAuthorized;

    case InvalidAction;

    case NotAvailable;

    case NotAllowed;

    case ConfirmationInvalid;

    case Cancelled;

    case RateLimited;

    case Failed;

    public function message(): string
    {
        return match ($this) {
            self::NotAuthorized => __('Deze chat heeft geen toegang tot de Mino-bot. Vraag de eigenaar om de chat te koppelen.', 'minomarkt'),
            self::InvalidAction => __('Ik kan deze opdracht of knop niet verwerken.', 'minomarkt'),
            self::NotAvailable => __('Deze actie is hier niet beschikbaar. Open /menu voor de beschikbare opties.', 'minomarkt'),
            self::NotAllowed => __('Je hebt geen rechten voor deze actie. Vraag de eigenaar om hulp als je deze actie nodig hebt.', 'minomarkt'),
            self::ConfirmationInvalid => __('Deze bevestiging is verlopen of is niet meer geldig. Open de actie opnieuw als je verder wilt.', 'minomarkt'),
            self::Cancelled => __('Je hebt deze actie geannuleerd.', 'minomarkt'),
            self::RateLimited => __('Er kwamen te veel opdrachten kort na elkaar binnen. Wacht even en probeer het opnieuw.', 'minomarkt'),
            self::Failed => __('Er ging iets mis tijdens deze actie. Controleer de huidige status via /menu voordat je het opnieuw probeert.', 'minomarkt'),
        };
    }
}
