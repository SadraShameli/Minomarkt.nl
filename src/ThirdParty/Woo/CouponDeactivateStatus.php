<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

enum CouponDeactivateStatus: string
{
    case Deactivated = 'deactivated';

    case Ineligible = 'ineligible';

    case Failed = 'failed';

    public function message(string $code): string
    {
        return match ($this) {
            self::Deactivated => sprintf(__('Kortingscode %s is uitgeschakeld.', 'minomarkt'), $code),
            self::Ineligible => sprintf(__('Kortingscode %s kan niet meer via dit scherm worden uitgeschakeld. Vernieuw het overzicht.', 'minomarkt'), $code),
            self::Failed => sprintf(__('Uitschakelen van kortingscode %s is niet gelukt. Probeer het opnieuw.', 'minomarkt'), $code),
        };
    }
}
