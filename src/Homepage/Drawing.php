<?php

declare(strict_types=1);

namespace App\Homepage;

enum Drawing: string
{
    case Bag = 'drawings/bag';
    case Birthday = 'drawings/birthday';
    case Burger = 'drawings/burger';
    case Butcher = 'drawings/butcher';
    case Clock = 'drawings/clock';
    case Dinner = 'drawings/dinner';
    case Gathering = 'drawings/gathering';
    case Grill = 'drawings/grill';
    case Groceries = 'drawings/groceries';
    case Parcel = 'drawings/parcel';
    case Pizza = 'drawings/pizza';
    case Wrap = 'drawings/wrap';

    public static function forReview(string $quote): self
    {
        return match (true) {
            mb_stripos($quote, 'burger') !== false => self::Burger,
            mb_stripos($quote, 'vlees') !== false => self::Butcher,
            default => self::Wrap,
        };
    }
}
