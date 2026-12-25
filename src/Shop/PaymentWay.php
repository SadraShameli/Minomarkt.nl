<?php

declare(strict_types=1);

namespace App\Shop;

enum PaymentWay: string
{
    case Ideal = 'mollie_wc_gateway_ideal';
    case Card = 'mollie_wc_gateway_creditcard';
    case Cash = 'cod';

    public function inSentence(): string
    {
        return match ($this) {
            self::Ideal => __('met iDEAL of Wero', 'minomarkt'),
            self::Card => __('met kaart', 'minomarkt'),
            self::Cash => __('contant bij het ophalen', 'minomarkt'),
        };
    }
}
