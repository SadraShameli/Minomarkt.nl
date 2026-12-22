<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

enum SectionDrawing: string
{
    case Bag = 'drawings/bag';
    case Card = 'account/card';
    case Coin = 'account/coin';
    case Heart = 'account/heart';
    case House = 'account/house';
    case Plate = 'account/plate';
}
