<?php

declare(strict_types=1);

namespace App\Order;

final readonly class PickupClosure
{
    public const DATE_FORMAT = 'Y-m-d';

    public function __construct(
        public int $postId,
        public \DateTimeImmutable $date,
        public string $reason,
        public string $closedBy,
    ) {
    }

    public function dateKey(): string
    {
        return $this->date->format(self::DATE_FORMAT);
    }
}
