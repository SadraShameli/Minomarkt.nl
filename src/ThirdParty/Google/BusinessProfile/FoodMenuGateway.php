<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile;

use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenus;

interface FoodMenuGateway
{
    public function publish(FoodMenus $menus): void;
}
