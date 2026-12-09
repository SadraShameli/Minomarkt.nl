<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

enum CouponCreateStatus: string
{
    case Created = 'created';

    case CodeTaken = 'code_taken';

    case Invalid = 'invalid';

    case Busy = 'busy';

    case Failed = 'failed';

    public function message(string $code): string
    {
        return match ($this) {
            self::Created => sprintf(__('Kortingscode %s is klaar voor gebruik.', 'minomarkt'), $code),
            self::CodeTaken => sprintf(__('Kortingscode %s bestaat al. Kies een andere code en probeer het opnieuw.', 'minomarkt'), $code),
            self::Invalid => sprintf(__('Ik kan kortingscode %s met deze gegevens niet aanmaken. Controleer de code en de kortingsinstellingen.', 'minomarkt'), $code),
            self::Busy => __('Er wordt al een kortingscode aangemaakt. Wacht even en probeer het opnieuw.', 'minomarkt'),
            self::Failed => sprintf(__('Kortingscode %s kon niet worden opgeslagen. Controleer de lijst met kortingscodes voordat je het opnieuw probeert.', 'minomarkt'), $code),
        };
    }
}
