<?php

declare(strict_types=1);

namespace App\Product\Availability;

enum AvailabilityKind: string
{
    case Product = 'p';
    case Option = 'o';
}
