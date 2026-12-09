<?php

declare(strict_types=1);

namespace App\Order;

final readonly class OrderStats
{
    /**
     * @param array<string, int>      $statusCounts
     * @param array<string, int>      $topProducts
     * @param list<PaymentTotal>      $payments
     * @param array<string, int>      $peakHours
     * @param array<string, int>      $sources
     * @param array<string, DayTotal> $days
     */
    public function __construct(
        public int $totalCount,
        public int $active,
        public float $revenue,
        public int $pickedUp,
        public int $cancelled,
        public int $overdueReady,
        public int $noShows,
        public int $notesCount,
        public array $statusCounts,
        public array $topProducts,
        public array $payments,
        public array $peakHours,
        public ?string $firstSlot,
        public ?string $lastSlot,
        public array $sources,
        public array $days,
        public float $paid = 0.0,
        public float $refunded = 0.0,
        public float $unpaid = 0.0,
        public float $cashPaid = 0.0,
        public float $cashDue = 0.0,
        public int $overduePreparation = 0,
    ) {
    }

    public function isEmpty(): bool
    {
        return $this->totalCount === 0;
    }

    public function average(): float
    {
        return $this->active > 0 ? $this->revenue / $this->active : 0.0;
    }

    public function count(OrderStatus $status): int
    {
        return $this->statusCounts[$status->value] ?? 0;
    }

    public function readyWaiting(): int
    {
        return max(0, $this->count(OrderStatus::READY_PICKUP) - $this->overdueReady);
    }
}
