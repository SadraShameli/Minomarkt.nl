<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\View;

final readonly class LoyaltyStep
{
    public function __construct(
        public string $title,
        public string $text,
        public LoyaltyDrawing $drawing,
    ) {
    }
}
