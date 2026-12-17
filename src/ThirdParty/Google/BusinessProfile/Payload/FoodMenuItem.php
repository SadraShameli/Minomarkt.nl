<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class FoodMenuItem extends GooglePayload
{
    /**
     * @param list<FoodMenuItemOption> $options
     */
    public function __construct(public MenuLabel $label, public FoodMenuItemAttributes $attributes, public array $options)
    {
    }

    /**
     * @return array{labels: list<MenuLabel>, attributes: FoodMenuItemAttributes, options?: non-empty-list<FoodMenuItemOption>}
     */
    public function jsonSerialize(): array
    {
        $payload = ['labels' => [$this->label], 'attributes' => $this->attributes];

        return $this->options === [] ? $payload : $payload + ['options' => $this->options];
    }
}
