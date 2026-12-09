<?php

declare(strict_types=1);

namespace App\Product;

final readonly class StockInfo
{
    public function __construct(
        public StockStatus $status,
        public string $label,
        public int $quantity,
    ) {
    }

    /**
     * @return array{status: string, class: string, label: string, quantity: int}
     */
    public function toArray(): array
    {
        return [
            'status' => $this->status->value,
            'class' => $this->status->value,
            'label' => $this->label,
            'quantity' => $this->quantity,
        ];
    }
}
