<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

enum OrderListPagerItemType: string
{
    case Page = 'page';
    case Dots = 'dots';
}
