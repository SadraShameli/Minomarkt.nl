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
    public static function ofPackage(bool $hasChoices): array
    {
        return [
            $hasChoices
                ? new HomeStep(__('Stel dit pakket samen', 'minomarkt'), __('Kies per gerecht je opties. Daarna staat het hele pakket in je winkelmandje.', 'minomarkt'), Drawing::Pizza)
                : new HomeStep(__('Bestel dit pakket', 'minomarkt'), __('Je zet het hele pakket in één keer in je winkelmandje.', 'minomarkt'), Drawing::Pizza),
            new HomeStep(__('Kies je afhaalmoment', 'minomarkt'), ShopFacts::pickupWindow(), Drawing::Clock),
            new HomeStep(__('Haal je eten op', 'minomarkt'), sprintf(__('Je eten staat warm klaar in %s. Parkeren is gratis.', 'minomarkt'), ShopFacts::location()), Drawing::Bag),
        ];
    }
}
