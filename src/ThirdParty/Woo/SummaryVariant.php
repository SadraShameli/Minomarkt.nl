<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo;

enum SummaryVariant: string
{
    case Cart = 'cart';
    case Checkout = 'checkout';

    public function block(): string
    {
        return match ($this) {
            self::Cart => 'mino-cart-summary',
            self::Checkout => 'mino-checkout-summary',
        };
    }
}
