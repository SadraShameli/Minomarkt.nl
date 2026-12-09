<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class FoodMenuItemAttributes extends GooglePayload
{
    /**
     * @param list<DietaryRestriction> $dietaryRestrictions
     */
    public function __construct(public Money $price, public array $dietaryRestrictions)
    {
    }

    /**
     * @return array{price: Money, dietaryRestriction: list<string>}
     */
    public function jsonSerialize(): array
    {
        return [
            'price' => $this->price,
            'dietaryRestriction' => array_map(static fn (DietaryRestriction $restriction): string => $restriction->value, $this->dietaryRestrictions),
        ];
    }
}
