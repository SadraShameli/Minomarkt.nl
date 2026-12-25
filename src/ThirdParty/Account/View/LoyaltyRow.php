<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class LoyaltyRow
{
    public function __construct(
        public string $label,
        public string $icon,
        public string $moment,
        public string $points,
        public string $value,
        public string $orderNumber,
        public string $orderUrl,
        public bool $isPending = false,
    ) {
    }
}
