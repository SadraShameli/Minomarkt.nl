<?php

declare(strict_types=1);

namespace App\Product;

final readonly class DepositAuditRow
{
    public function __construct(
        public int $productId,
        public string $name,
        public string $price,
        public DepositClass $class,
        public int $optionGroups,
    ) {
    }

    public function deposit(): float
    {
        return $this->class->amount();
    }

    public function hasPrice(): bool
    {
        return $this->price !== '';
    }

    public function priceMinusDeposit(): ?float
    {
        return $this->hasPrice() ? (float) $this->price - $this->deposit() : null;
    }
}
