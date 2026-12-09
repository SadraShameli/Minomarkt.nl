<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\Schema\RestrictedDiet;

enum DietaryRestriction: string
{
    case Vegetarian = 'VEGETARIAN';

    case Vegan = 'VEGAN';

    case Halal = 'HALAL';

    case GlutenFree = 'GLUTEN_FREE';

    public function diet(): RestrictedDiet
    {
        return match ($this) {
            self::Vegetarian => RestrictedDiet::VEGETARIAN,
            self::Vegan => RestrictedDiet::VEGAN,
            self::Halal => RestrictedDiet::HALAL,
            self::GlutenFree => RestrictedDiet::GLUTEN_FREE,
        };
    }

    /**
     * @return list<self>
     */
    public static function forProduct(int $productId): array
    {
        $diets = RestrictedDiet::forProduct($productId);

        return array_values(array_filter(self::cases(), static fn (self $restriction): bool => in_array($restriction->diet()->value, $diets, true)));
    }
}
