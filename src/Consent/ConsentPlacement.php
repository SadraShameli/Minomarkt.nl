<?php

declare(strict_types=1);

namespace App\Consent;

use App\Core\StorefrontPage;

enum ConsentPlacement: string
{
    case Corner = 'corner';
    case Order = 'order';

    public static function current(): self
    {
        $ordersBesideIt = array_any(
            [StorefrontPage::Product, StorefrontPage::Bundle, StorefrontPage::Cart, StorefrontPage::Checkout],
            static fn (StorefrontPage $page): bool => $page->isPresent(),
        );

        return $ordersBesideIt ? self::Order : self::Corner;
    }
}
