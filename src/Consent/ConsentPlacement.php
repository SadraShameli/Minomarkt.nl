<?php

declare(strict_types=1);

namespace App\Consent;

use App\Core\StorefrontPage;
use App\Core\WooContext;

enum ConsentPlacement: string
{
    case Corner = 'corner';
    case Order = 'order';

    public static function current(): self
    {
        $ordersBesideIt = StorefrontPage::Product->isPresent()
            || StorefrontPage::Bundle->isPresent()
            || (self::isOrdering() && WooContext::cart()?->is_empty() === false);

        return $ordersBesideIt ? self::Order : self::Corner;
    }

    private static function isOrdering(): bool
    {
        return StorefrontPage::Cart->isPresent()
            || (StorefrontPage::Checkout->isPresent() && !is_order_received_page() && !is_checkout_pay_page());
    }
}
