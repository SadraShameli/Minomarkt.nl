<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

enum OptionInventoryOperation
{
    case Synchronize;
    case Restore;
}
