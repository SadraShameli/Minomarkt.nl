<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum ShortfallPolicy
{
    case Reject;
    case CapAndFlag;
}
