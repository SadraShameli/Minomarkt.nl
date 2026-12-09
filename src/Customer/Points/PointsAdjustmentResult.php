<?php

declare(strict_types=1);

namespace App\Customer\Points;

final readonly class PointsAdjustmentResult
{
    public function __construct(
        public PointsAdjustmentStatus $status,
        public int $balanceBefore,
        public int $balanceAfter,
        public ?int $entryId = null,
    ) {
    }

    public static function refused(PointsAdjustmentStatus $status, int $balance = 0, ?int $entryId = null): self
    {
        return new self($status, $balance, $balance, $entryId);
    }
}
