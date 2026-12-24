<?php

declare(strict_types=1);

namespace App\ThirdParty\Checkout;

use App\Core\WooContext;

enum CheckoutView: string
{
    case Form = 'form';
    case Empty = 'empty';
    case Pay = 'pay';
    case Received = 'received';

    public static function current(): self
    {
        return match (true) {
            is_wc_endpoint_url('order-received') => self::Received,
            is_wc_endpoint_url('order-pay') => self::Pay,
            WooContext::cart()?->is_empty() ?? true => self::Empty,
            default => self::Form,
        };
    }

    public function showsMenu(): bool
    {
        return $this === self::Received;
    }

    public function showsSteps(): bool
    {
        return $this === self::Form || $this === self::Pay;
    }

    public function isPaying(): bool
    {
        return $this === self::Pay;
    }
}
