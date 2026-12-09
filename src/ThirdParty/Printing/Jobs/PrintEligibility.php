<?php

declare(strict_types=1);

namespace App\ThirdParty\Printing\Jobs;

use App\Order\Order;

final class PrintEligibility
{
    public static function canSubmit(Order $order): bool
    {
        return $order->wc()->is_paid();
    }
}
