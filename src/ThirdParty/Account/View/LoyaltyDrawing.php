<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

enum LoyaltyDrawing: string
{
    case Coin = 'account/coin';
    case Bag = 'drawings/bag';
    case Phone = 'account/phone';
}
