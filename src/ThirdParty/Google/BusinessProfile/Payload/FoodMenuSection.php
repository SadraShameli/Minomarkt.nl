<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;
use App\ThirdParty\Google\BusinessProfile\MenuValidationFailed;

final readonly class FoodMenuSection extends GooglePayload
{
    /**
     * @param non-empty-list<FoodMenuItem> $items
     */
    public function __construct(public MenuLabel $label, public array $items)
    {
        if ($items === []) {
            throw new MenuValidationFailed('een categorie bevat geen producten.');
        }
    }

    /**
     * @return array{labels: list<MenuLabel>, items: non-empty-list<FoodMenuItem>}
     */
    public function jsonSerialize(): array
    {
        return ['labels' => [$this->label], 'items' => $this->items];
    }
}
