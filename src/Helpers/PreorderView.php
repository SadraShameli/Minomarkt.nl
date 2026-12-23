<?php

declare(strict_types=1);

namespace App\Helpers;

use App\Product\Preorder;
use App\Product\Product;

final readonly class PreorderView
{
    public function __construct(
        public string $pickupLabel,
        public string $orderUntilLabel,
        public bool $isOpen,
        public bool $isSoldOut,
    ) {
    }

    public static function forProduct(\WC_Product $product): ?self
    {
        $preorder = Product::from($product)->preorder();
        if ($preorder === null) {
            return null;
        }

        return self::of($preorder, !$product->is_in_stock());
    }

    public static function of(Preorder $preorder, bool $isSoldOut = false): self
    {
        return new self(
            pickupLabel: $preorder->pickupLabel(),
            orderUntilLabel: $preorder->orderUntilLabel(),
            isOpen: $preorder->isOpenNow(),
            isSoldOut: $isSoldOut,
        );
    }

    /**
     * @return array{pickupLabel: string, orderUntilLabel: string, isOpen: bool, isSoldOut: bool}
     */
    public function toArray(): array
    {
        return [
            'pickupLabel' => $this->pickupLabel,
            'orderUntilLabel' => $this->orderUntilLabel,
            'isOpen' => $this->isOpen,
            'isSoldOut' => $this->isSoldOut,
        ];
    }
}
