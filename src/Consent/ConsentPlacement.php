<?php

declare(strict_types=1);

namespace App\Consent;

use App\Core\StorefrontPage;

enum ConsentPlacement: string
{
    case Corner = 'corner';
    case Home = 'home';
    case Photo = 'photo';
    case Listing = 'listing';
    case Order = 'order';
    case Missing = 'missing';
    case Catering = 'catering';
    case Welcome = 'welcome';
    case Search = 'search';

    public static function current(): self
    {
        return match (true) {
            StorefrontPage::Missing->isPresent() => self::Missing,
            StorefrontPage::Home->isPresent() => self::Home,
            StorefrontPage::Product->isPresent(), StorefrontPage::Bundle->isPresent() => self::Photo,
            StorefrontPage::Cart->isPresent(), StorefrontPage::Checkout->isPresent() => self::Order,
            StorefrontPage::Search->isPresent() => self::Search,
            StorefrontPage::Catalogue->isPresent() => self::Listing,
            StorefrontPage::Catering->isPresent() => self::Catering,
            StorefrontPage::Welcome->isPresent() => self::Welcome,
            default => self::Corner,
        };
    }
}
