<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile\Payload;

use App\ThirdParty\Google\Payload\GooglePayload;

final readonly class FoodMenus extends GooglePayload
{
    public function __construct(public string $name, public FoodMenu $menu)
    {
    }

    /**
     * @return array{name: string, menus: list<FoodMenu>}
     */
    public function jsonSerialize(): array
    {
        return ['name' => $this->name, 'menus' => [$this->menu]];
    }
}
