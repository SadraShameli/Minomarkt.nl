<?php

declare(strict_types=1);

namespace App\Customer;

enum MarketingChannel: string
{
    case Email = 'email';

    public function label(): string
    {
        return match ($this) {
            self::Email => __('E-mail', 'minomarkt'),
        };
    }

    public function addressFrom(\WC_Order $order): string
    {
        return match ($this) {
            self::Email => (string) $order->get_billing_email(),
        };
    }

    public function normalise(string $address): string
    {
        return match ($this) {
            self::Email => strtolower(trim($address)),
        };
    }
}
