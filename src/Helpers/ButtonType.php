<?php

declare(strict_types=1);

namespace App\Helpers;

enum ButtonType: string
{
    case Primary = 'primary';
    case Secondary = 'secondary';
    case SecondaryOutline = 'secondary-outline';
    case Link = 'link';
}
