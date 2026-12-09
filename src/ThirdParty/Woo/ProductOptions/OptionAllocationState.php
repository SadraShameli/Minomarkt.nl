<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

enum OptionAllocationState: string
{
    case Reserved = 'reserved';
    case Committed = 'committed';
    case Consumed = 'consumed';
    case Released = 'released';
}
