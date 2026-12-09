<?php

declare(strict_types=1);

namespace App\Product;

final readonly class PreorderWindow
{
    public function __construct(
        public int $productId,
        public string $name,
        public Preorder $preorder,
        public bool $isOpen,
        public bool $inStock,
        public ?int $remaining,
        public int $purchased = 0,
        public int $toPrepare = 0,
    ) {
    }

    public function isOrderable(): bool
    {
        return $this->isOpen && $this->inStock;
    }
}
