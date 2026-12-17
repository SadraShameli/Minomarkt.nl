<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class FoodMenuItemAttributes extends GooglePayload
{
    /**
     * @param list<DietaryRestriction> $dietaryRestrictions
     */
    public function __construct(public Money $price, public array $dietaryRestrictions, public ?Spiciness $spiciness)
    {
    }

    /**
     * @return array{price: Money, dietaryRestriction: list<string>, spiciness?: string}
     */
    public function jsonSerialize(): array
    {
        $payload = [
            'price' => $this->price,
            'dietaryRestriction' => array_map(static fn (DietaryRestriction $restriction): string => $restriction->value, $this->dietaryRestrictions),
        ];

        return $this->spiciness === null ? $payload : $payload + ['spiciness' => $this->spiciness->value];
    }
}
