<?php

declare(strict_types=1);

namespace App\ThirdParty\Analytics;

enum Ga4Event: string
{
    case OrderPlaced = 'order_placed';

    case Purchase = 'purchase';
}
