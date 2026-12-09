<?php

declare(strict_types=1);

namespace App\ThirdParty\Loyalty;

final readonly class PendingOrderPoints
{
    public function __construct(
        public \WC_Order $order,
        public int $points,
    ) {
    }
}
