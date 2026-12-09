<?php

declare(strict_types=1);

namespace App\ThirdParty\Woo\ProductOptions;

final readonly class OptionStockKey
{
    private const int MAX_SLUG_BYTES = 65535;

    public function __construct(public int $productId, public int $groupId, public string $slug)
    {
        if ($productId <= 0 || $groupId <= 0 || $slug === '' || strlen($slug) > self::MAX_SLUG_BYTES) {
            throw new OptionInventoryRejected();
        }
    }

    public function identity(): string
    {
        return implode('|', [$this->productId, $this->groupId, $this->slugHash()]);
    }

    public function slugHash(): string
    {
        return hash('sha256', $this->slug);
    }
}
