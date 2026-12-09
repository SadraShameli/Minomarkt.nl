<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

enum LedgerScope
{
    case Managed;
    case Historical;
}
