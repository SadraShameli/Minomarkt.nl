<?php

declare(strict_types=1);

namespace App\ThirdParty\Algolia;

final readonly class AlgoliaPurchaseLine
{
    public function __construct(
        public int $productId,
        public float $unitPrice,
        public int $quantity,
        public ?string $queryId = null,
    ) {
    }

    public function withQueryId(string $queryId): self
    {
        return new self($this->productId, $this->unitPrice, $this->quantity, $queryId);
    }

    public function value(): float
    {
        return $this->unitPrice * $this->quantity;
    }

    /**
     * @return array<string, float|int|string>
     */
    public function objectData(): array
    {
        $data = ['price' => round($this->unitPrice, 2), 'quantity' => $this->quantity];
        if ($this->queryId !== null) {
            $data['queryID'] = $this->queryId;
        }

        return $data;
    }
}
