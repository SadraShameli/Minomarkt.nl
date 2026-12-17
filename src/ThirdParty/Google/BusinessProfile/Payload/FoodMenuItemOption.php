<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class FoodMenuItemOption extends GooglePayload
{
    public function __construct(public MenuLabel $label, public FoodMenuItemAttributes $attributes)
    {
    }

    /**
     * @return array{labels: list<MenuLabel>, attributes: FoodMenuItemAttributes}
     */
    public function jsonSerialize(): array
    {
        return ['labels' => [$this->label], 'attributes' => $this->attributes];
    }
}
