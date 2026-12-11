<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\ThirdParty\Checkout\CheckoutRejection;

enum SlotAvailability: string
{
    case Offered = 'offered';
    case Full = 'full';
    case NotOffered = 'not_offered';

    public function rejection(): ?CheckoutRejection
    {
        return match ($this) {
            self::Offered => null,
            self::Full => CheckoutRejection::PickupSlotFull,
            self::NotOffered => CheckoutRejection::PickupSlotNotOffered,
        };
    }

    public function notice(): ?string
    {
        return match ($this) {
            self::Offered => null,
            self::Full => __('Dit afhaalmoment is helaas net volgeboekt. Kies een ander tijdstip.', 'minomarkt'),
            self::NotOffered => __('Dit afhaalmoment is niet (meer) beschikbaar. Kies een ander tijdstip.', 'minomarkt'),
        };
    }
}
