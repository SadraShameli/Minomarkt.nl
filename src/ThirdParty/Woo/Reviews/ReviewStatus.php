<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\Reviews;

final readonly class ReviewStatus
{
    /**
     * @param list<ReviewOutcomeTally> $skipped
     */
    public function __construct(
        public int $sentToday,
        public int $sentThisWeek,
        public int $eligible,
        public array $skipped,
        public int $awaitingModeration,
        public bool $emailEnabled,
    ) {
    }
}
