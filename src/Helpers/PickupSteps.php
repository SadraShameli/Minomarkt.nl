<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Homepage\HomeStep;
use App\Pages\Drawing;
use App\Shop\ShopFacts;

final class PickupSteps
{
    /**
     * @return list<HomeStep>
     */
    public static function all(): array
    {
        return [
            new HomeStep(__('Kies je gerechten', 'minomarkt'), __('Stel je bestelling samen op het menu: pizza, döner, kapsalon, schotel of een voordelig pakket.', 'minomarkt'), Drawing::Pizza),
            new HomeStep(__('Kies je afhaalmoment', 'minomarkt'), ShopFacts::pickupWindow(), Drawing::Clock),
            new HomeStep(__('Haal je eten op', 'minomarkt'), sprintf(__('Je eten staat warm klaar in %s.', 'minomarkt'), ShopFacts::location()) . ' ' . ShopFacts::parkingSentence(), Drawing::Bag),
        ];
    }
}
