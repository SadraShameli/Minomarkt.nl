<?php

declare(strict_types=1);

namespace App\ThirdParty\Sentry;

enum SentryOperation: string
{
    case Twig = 'template.render';

    case CartTotals = 'cart.totals';

    case PickupTimes = 'pickup.times';
}
