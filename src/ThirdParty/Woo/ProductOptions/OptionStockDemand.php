<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class OptionStockDemand
{
    public function __construct(public OptionStockKey $key, public int $quantity, public int $itemId = 0)
    {
        if ($quantity <= 0 || $itemId < 0) {
            throw new OptionInventoryRejected();
        }
    }

    public function withAdded(self $other): self
    {
        if ($this->key->identity() !== $other->key->identity() || $this->quantity > PHP_INT_MAX - $other->quantity) {
            throw new OptionInventoryRejected();
        }

        return new self($this->key, $this->quantity + $other->quantity);
    }
}
