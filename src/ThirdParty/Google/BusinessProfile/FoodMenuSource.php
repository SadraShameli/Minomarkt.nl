<?php

declare(strict_types=1);

namespace App\ThirdParty\Google\BusinessProfile;

use App\ThirdParty\Google\BusinessProfile\Payload\FoodMenu;

interface FoodMenuSource
{
    public function build(): FoodMenu;
}
