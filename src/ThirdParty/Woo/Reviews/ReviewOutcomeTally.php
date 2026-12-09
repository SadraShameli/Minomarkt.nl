<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\Reviews;

use App\ThirdParty\Notifications\ReviewRequest\ReviewRequestOutcome;

final readonly class ReviewOutcomeTally
{
    public function __construct(
        public ReviewRequestOutcome $outcome,
        public int $count,
    ) {
    }
}
