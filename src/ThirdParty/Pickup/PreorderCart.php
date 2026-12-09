<?php

declare(strict_types=1);

namespace App\ThirdParty\Pickup;

use App\Product\Preorder;
use App\Product\Product;

final readonly class PreorderCart
{
    /**
     * @param array<string, Preorder> $preordersByPickupDate
     */
    private function __construct(
        private array $preordersByPickupDate,
    ) {
    }

    public static function fromCart(\WC_Cart $cart): self
    {
        $preorders = [];
        foreach ($cart->get_cart() as $item) {
            $preorder = Product::find((int) $item['product_id'])?->preorder();
            if ($preorder !== null) {
                $preorders[$preorder->pickupDateKey()] ??= $preorder;
            }
        }

        return new self($preorders);
    }

    public static function current(): self
    {
        $cart = function_exists('WC') ? WC()->cart : null;

        return $cart instanceof \WC_Cart ? self::fromCart($cart) : new self([]);
    }

    public function isPreorder(): bool
    {
        return $this->preordersByPickupDate !== [];
    }

    public function preorder(): ?Preorder
    {
        $pickupDate = array_key_first($this->preordersByPickupDate);

        return $pickupDate !== null && count($this->preordersByPickupDate) === 1
            ? $this->preordersByPickupDate[$pickupDate]
            : null;
    }

    public function pickupDate(): ?\DateTimeImmutable
    {
        return $this->preorder()?->pickupDate;
    }

    public function issue(): ?PreorderCartIssue
    {
        return count($this->preordersByPickupDate) > 1 ? PreorderCartIssue::ConflictingDates : null;
    }
}
